import AsyncStorage from '@react-native-async-storage/async-storage';

const GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const BRAND_VOICE_KEY = 'bomnous.seller.brand_voice';

export type BrandVoice = {
  tone: string;
  keywords: string[];
  lastUpdated: string;
};

export type PriceRange = { min: number; max: number };

// --------------------------------------------------------------------------
// Brand voice persistence
// --------------------------------------------------------------------------

export async function getBrandVoice(): Promise<BrandVoice | null> {
  try {
    const raw = await AsyncStorage.getItem(BRAND_VOICE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BrandVoice;
  } catch {
    return null;
  }
}

export async function saveBrandVoice(voice: BrandVoice): Promise<void> {
  try {
    await AsyncStorage.setItem(BRAND_VOICE_KEY, JSON.stringify(voice));
  } catch {
    // fail silently
  }
}

// --------------------------------------------------------------------------
// Core Groq helper
// --------------------------------------------------------------------------

async function groqRequest(
  messages: Array<{ role: string; content: string }>,
  maxTokens = 400,
): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY?.trim() ?? '';
  if (!apiKey) throw new Error('EXPO_PUBLIC_GROQ_API_KEY is not set');

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: GROQ_MODEL, max_tokens: maxTokens, messages }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Groq error (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() ?? '';
}

// --------------------------------------------------------------------------
// AI description generator
// --------------------------------------------------------------------------

export async function generateProductDescription(
  name: string,
  keywords: string,
  category: string,
  price: number,
): Promise<string> {
  const voice = await getBrandVoice();
  const voiceInstruction = voice
    ? `Write in a ${voice.tone} brand voice. Naturally include terms like: ${voice.keywords.join(', ')}.`
    : 'Write in an engaging, stylish fashion copywriting voice.';

  const result = await groqRequest(
    [
      {
        role: 'system',
        content:
          'You are a fashion copywriter for Bomnous, a North Cyprus fashion marketplace. Write concise, compelling product descriptions in 2-3 sentences. No bullet points, no headers. Just flowing prose.',
      },
      {
        role: 'user',
        content: `${voiceInstruction}

Product: ${name}
Category: ${category}
Price: ₺${price}
Keywords / Features: ${keywords || 'stylish, quality, trending'}

Write only the description text — nothing else.`,
      },
    ],
    200,
  );

  // update brand voice silently after a listing is created
  void inferAndSaveBrandVoice(result, category);

  return result;
}

// --------------------------------------------------------------------------
// AI price suggestion
// --------------------------------------------------------------------------

export async function suggestPrice(
  name: string,
  category: string,
): Promise<PriceRange | null> {
  try {
    const result = await groqRequest(
      [
        {
          role: 'system',
          content:
            'You are a fashion pricing expert for a North Cyprus online marketplace. Return ONLY two integers separated by a dash representing a realistic min–max Turkish Lira price range. Example: "250-450". No other text.',
        },
        {
          role: 'user',
          content: `Product: ${name}\nCategory: ${category}\nSuggest a realistic price range in Turkish Lira (₺).`,
        },
      ],
      30,
    );

    const match = result.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (!match) return null;
    return { min: Number(match[1]), max: Number(match[2]) };
  } catch {
    return null;
  }
}

// --------------------------------------------------------------------------
// Brand voice inference (best-effort, runs after each listing)
// --------------------------------------------------------------------------

async function inferAndSaveBrandVoice(
  description: string,
  category: string,
): Promise<void> {
  try {
    const result = await groqRequest(
      [
        {
          role: 'system',
          content:
            'Analyse this fashion product description and return ONLY valid JSON: {"tone": "<2-3 word brand voice>", "keywords": ["word1", "word2", "word3"]}. Nothing else.',
        },
        {
          role: 'user',
          content: `Description: ${description}\nCategory: ${category}`,
        },
      ],
      80,
    );

    const parsed = JSON.parse(result) as { tone?: string; keywords?: string[] };
    if (parsed.tone) {
      await saveBrandVoice({
        tone: parsed.tone,
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
        lastUpdated: new Date().toISOString(),
      });
    }
  } catch {
    // inference failure is non-fatal
  }
}
