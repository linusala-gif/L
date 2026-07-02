export const C = {
  surface: '#0C0C0E',
  onSurface: '#F2F2F2',
  surfaceSecondary: '#151619',
  onSurfaceSecondary: '#A0A0A5',
  surfaceTertiary: '#1E1F24',
  onSurfaceTertiary: '#7B7C82',
  brand: '#C7A65B',
  onBrand: '#0C0C0E',
  brandSecondary: '#342C19',
  onBrandSecondary: '#C7A65B',
  brandTertiary: '#221E14',
  onBrandTertiary: '#E5D2A5',
  success: '#2D4A37',
  onSuccess: '#AEE5C0',
  warning: '#5C421C',
  onWarning: '#F2C787',
  error: '#522222',
  onError: '#EAA8A8',
  border: '#282A30',
  borderStrong: '#3F424A',
};

export const F = {
  display: 'Fraunces-SemiBold',
  displayBold: 'Fraunces-Bold',
  regular: 'Geist-Regular',
  medium: 'Geist-Medium',
  semibold: 'Geist-SemiBold',
  bold: 'Geist-Bold',
};

export const PROJECT_STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  planering: { label: 'Planering', bg: C.warning, fg: C.onWarning },
  pagaende: { label: 'Pågående', bg: C.success, fg: C.onSuccess },
  pausad: { label: 'Pausad', bg: C.surfaceTertiary, fg: C.onSurfaceSecondary },
  avslutad: { label: 'Avslutad', bg: C.brandSecondary, fg: C.onBrandSecondary },
};

export const INVOICE_STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  utkast: { label: 'Utkast', bg: C.surfaceTertiary, fg: C.onSurfaceSecondary },
  skickad: { label: 'Skickad', bg: C.warning, fg: C.onWarning },
  accepterad: { label: 'Accepterad', bg: C.success, fg: C.onSuccess },
  betald: { label: 'Betald', bg: C.success, fg: C.onSuccess },
};

export const formatSEK = (n: number) =>
  new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 0 }).format(n || 0);

export const FALLBACK_PROJECT_IMG =
  'https://images.unsplash.com/photo-1592395700302-d433884e8d45?crop=entropy&cs=srgb&fm=jpg&q=85&w=800';
export const LOGIN_BG =
  'https://images.unsplash.com/photo-1526289034009-0240ddb68ce3?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200';
