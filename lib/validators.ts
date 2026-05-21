/**
 * lib/validators.ts — shared form validation rules
 * Each function returns null on success or an error string on failure.
 */

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/\d/.test(password)) return 'Password must contain at least one number.';
  return null;
}

export function validateConfirmPassword(password: string, confirm: string): string | null {
  if (!confirm) return 'Please confirm your password.';
  if (password !== confirm) return 'Passwords do not match.';
  return null;
}

export function validateFullName(name: string): string | null {
  if (!name.trim()) return 'Full name is required.';
  if (name.trim().length < 2) return 'Full name must be at least 2 characters.';
  if (!/^[a-zA-ZğüşıöçĞÜŞİÖÇ\s]+$/.test(name.trim())) return 'Full name may only contain letters and spaces.';
  return null;
}

export function validateProductName(name: string): string | null {
  if (!name.trim()) return 'Product name is required.';
  if (name.trim().length < 3) return 'Product name must be at least 3 characters.';
  if (name.trim().length > 100) return 'Product name must be under 100 characters.';
  return null;
}

export function validatePrice(price: string): string | null {
  if (!price.trim()) return 'Price is required.';
  const n = parseFloat(price.replace(/[₺TL,\s]/gi, ''));
  if (isNaN(n) || n <= 0) return 'Enter a valid positive price.';
  if (n > 99999) return 'Price must be under ₺99,999.';
  return null;
}

export function validateDescription(desc: string): string | null {
  if (!desc.trim()) return 'Description is required.';
  if (desc.trim().length < 20) return 'Description must be at least 20 characters.';
  if (desc.trim().length > 1000) return 'Description must be under 1000 characters.';
  return null;
}

export function validateImageFile(file: { size: number; type: string }): string | null {
  const allowed = ['image/jpeg', 'image/png', 'image/jpg'];
  if (!allowed.includes(file.type)) return 'Only JPEG and PNG images are allowed.';
  if (file.size > 5 * 1024 * 1024) return 'Image must be under 5 MB.';
  return null;
}

export function validatePhoneNumber(phone: string): string | null {
  if (!phone || !phone.trim()) return null; // optional
  if (!/^\+?\d{10,15}$/.test(phone.trim())) return 'Enter a valid phone number (10–15 digits).';
  return null;
}
