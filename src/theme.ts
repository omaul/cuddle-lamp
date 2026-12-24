export const colors = {
    background: '#191613',
    surface: '#221e1b',
    input: '#171411',
    selected: '#2e2925',
    accentSurface: '#3d2c24',
    border: '#433c36',
    accent: '#ffbb86',
    signal: '#a4d3a1',
    ink: '#25170e',
    text: '#f2f0ee',
    secondary: '#b9b1a9',
    error: '#ffc0c8',
};

export const fontSizes = { caption: 11, small: 14, body: 16, heading: 18, title: 24, display: 32 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radii = { sm: 12, md: 16, lg: 20, xl: 26 };

/** Подписи вкладок и крупные заголовки растут вместе с системным текстом только до этого предела, иначе слова рвутся. */
export const MAX_LABEL_SCALE = 1.5;
