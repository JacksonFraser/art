import { createTheme } from '@mui/material/styles'
import type { ThemeOptions } from '@mui/material/styles'

/**
 * The gallery's look: black, white and greys, with type and space doing the
 * work and the art bringing the colour. Change how a kind of thing looks here,
 * so every page follows.
 */
const shared: ThemeOptions = {
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: "'Geist Variable', ui-sans-serif, system-ui, sans-serif",
    h1: {
      fontSize: 'clamp(2.5rem, 6vw, 4.75rem)',
      fontWeight: 600,
      lineHeight: 1,
      letterSpacing: '-0.045em',
      textWrap: 'balance',
    },
    h2: {
      fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)',
      fontWeight: 600,
      lineHeight: 1.1,
      letterSpacing: '-0.035em',
      textWrap: 'balance',
    },
    h3: {
      fontSize: '1.375rem',
      fontWeight: 600,
      lineHeight: 1.25,
      letterSpacing: '-0.02em',
    },
    /** The sentence or two under a heading. */
    subtitle1: { fontSize: '1.1875rem', lineHeight: 1.5, textWrap: 'pretty' },
    subtitle2: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.35 },
    button: { fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999 },
        sizeMedium: { minHeight: 44, paddingInline: 22 },
        sizeLarge: { minHeight: 54, paddingInline: 32, fontSize: '1.0625rem' },
        text: { paddingInline: 14 },
      },
    },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiContainer: { defaultProps: { maxWidth: 'xl' } },
    MuiDialog: {
      defaultProps: { fullWidth: true, maxWidth: 'xs' },
      styleOverrides: { paper: { borderRadius: 20, padding: 8 } },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.375rem' } } },
    MuiInputLabel: {
      // A field that can be left empty says so instead.
      styleOverrides: { asterisk: { display: 'none' } },
    },
    MuiLink: { defaultProps: { color: 'inherit' } },
    MuiTextField: { defaultProps: { fullWidth: true } },
  },
}

export const light = createTheme(shared, {
  palette: {
    primary: { main: '#0a0a0a', dark: '#2b2b2b', contrastText: '#fff' },
    text: { primary: '#0a0a0a', secondary: '#666' },
    divider: '#e6e6e6',
    background: { default: '#fff', paper: '#fff' },
    /** What pictures hang on. */
    action: { hover: '#f4f4f4' },
  },
})

/** For the parts of a page that are black with everything on them white. */
export const dark = createTheme(shared, {
  palette: {
    mode: 'dark',
    primary: { main: '#fff', dark: '#dcdcdc', contrastText: '#0a0a0a' },
    text: { primary: '#fff', secondary: '#a6a6a6' },
    divider: '#2b2b2b',
    background: { default: '#0a0a0a', paper: '#0a0a0a' },
    action: { hover: '#1a1a1a' },
  },
})
