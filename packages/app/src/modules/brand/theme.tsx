import {
  createUnifiedTheme,
  genPageTheme,
  palettes,
  UnifiedThemeProvider,
} from '@backstage/theme';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { ThemeBlueprint } from '@backstage/plugin-app-react';
import LightIcon from '@material-ui/icons/WbSunny';
import DarkIcon from '@material-ui/icons/Brightness2';
import './pretendard/pretendard.css';
import './brand.css';

const fontFamily =
  '"Pretendard Variable", "Segoe UI", "Apple SD Gothic Neo", -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';

/** Clear surfaces with a touch of blue, and the blue end of the logo for links and buttons. */
const COLORS = {
  light: {
    page: '#f5f8ff',
    surface: '#ffffff',
    hover: '#eaf0ff',
    border: '#dfe6f5',
    text: '#121829',
    muted: '#525d78',
    accent: '#1b5cff',
    accentHover: '#0b43d6',
    accentText: '#ffffff',
    selected: '#dce8ff',
    shadow: '0 1px 2px rgb(24 48 110 / 5%), 0 8px 24px rgb(24 48 110 / 6%)',
  },
  dark: {
    page: '#0e111b',
    surface: '#171c2b',
    hover: '#222a3f',
    border: '#2a3349',
    text: '#f3f6ff',
    muted: '#a9b5d0',
    accent: '#7db4ff',
    accentHover: '#a8ceff',
    accentText: '#041a3d',
    selected: '#1c3873',
    shadow: 'none',
  },
};

const PAGES = [
  'home',
  'documentation',
  'tool',
  'service',
  'website',
  'library',
  'other',
  'app',
  'apis',
  'card',
];

function makeTheme(mode: 'light' | 'dark') {
  const c = COLORS[mode];
  // Page headers are part of the page, not a coloured band
  const header = genPageTheme({
    colors: [c.page],
    shape: 'linear-gradient(transparent, transparent)',
    options: { fontColor: c.text },
  });
  return createUnifiedTheme({
    palette: {
      ...palettes[mode],
      primary: { main: c.accent, contrastText: c.accentText },
      secondary: { main: c.accent, contrastText: c.accentText },
      background: { default: c.page, paper: c.surface },
      text: { primary: c.text, secondary: c.muted },
      border: c.border,
      link: c.accent,
      linkHover: c.accentHover,
      tabbar: { indicator: c.accent },
      navigation: {
        background: c.surface,
        indicator: c.accent,
        color: c.muted,
        selectedColor: c.text,
        navItem: { hoverBackground: c.hover },
        submenu: { background: c.surface },
      },
    },
    fontFamily,
    defaultPageTheme: 'home',
    pageTheme: Object.fromEntries(PAGES.map(name => [name, header])),
    components: {
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'unset' },
          rounded: { borderRadius: 16 },
          elevation1: { boxShadow: c.shadow },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 999, textTransform: 'none' },
          text: { padding: undefined },
        },
      },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 12 } } },
      MuiAccordion: {
        styleOverrides: {
          rounded: {
            '&:first-child': {
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
            },
            '&:last-child': {
              borderBottomLeftRadius: 16,
              borderBottomRightRadius: 16,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { backgroundColor: c.hover, color: c.text },
          outlined: { backgroundColor: 'transparent', borderColor: c.border },
        },
      },
      MuiListItem: {
        styleOverrides: {
          root: {
            '&$selected, &$selected:hover': { backgroundColor: c.selected },
          },
        },
      },
      BackstageSelectInputBase: {
        styleOverrides: {
          input: {
            borderRadius: 12,
            borderColor: c.border,
            '&:focus': { borderRadius: 12 },
          },
        },
      },
      // The label has no width of its own, so Korean broke after every letter
      BackstageAutocomplete: {
        styleOverrides: { label: { '& > span': { whiteSpace: 'nowrap' } } },
      },
      CatalogReactUserListPicker: {
        styleOverrides: { root: { backgroundColor: 'transparent' } },
      },
      // Ways to other places, not the one thing to do: no accent until pointed at
      BackstageIconLinkVertical: {
        styleOverrides: {
          link: { alignContent: 'start' },
          primary: { color: c.muted, '&:hover': { color: c.accent } },
          label: { textTransform: 'none', letterSpacing: 0 },
        },
      },
      BackstageHeaderIconLinkRow: {
        styleOverrides: { links: { gridAutoColumns: 'max-content' } },
      },
      BackstageHeader: { styleOverrides: { header: { boxShadow: 'none' } } },
      BackstageSidebar: {
        styleOverrides: {
          drawer: { borderRight: `1px solid ${c.border}` },
        },
      },
      // A rounded row inside the menu instead of a full-width bar. The icons stay where they are when it folds.
      BackstageSidebarItem: {
        styleOverrides: {
          root: { height: 42, margin: '2px 12px', borderRadius: 12 },
          buttonItem: { minWidth: 0, margin: '2px 12px' },
          open: {
            '@media (min-width:600px)': { width: 'calc(100% - 24px)' },
          },
          closed: { width: 48 },
          iconContainer: { width: 48, marginRight: -6 },
          label: { fontWeight: 600 },
          selected: {
            '&$root': { borderLeft: 'none', background: c.selected },
            '&$closed': { width: 48 },
            '& $closedItemIcon': { paddingRight: 0 },
            '& $iconContainer': { marginLeft: 0, color: c.accent },
          },
        },
      },
    } as any, // Backstage's own components are not in the type
  });
}

const themes = { light: makeTheme('light'), dark: makeTheme('dark') };

// Same names as the built-in themes, so these replace them.
export const themeModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    ThemeBlueprint.make({
      name: 'light',
      params: {
        theme: {
          id: 'light',
          title: 'Light',
          variant: 'light',
          icon: <LightIcon />,
          Provider: ({ children }) => (
            <UnifiedThemeProvider theme={themes.light}>
              {children}
            </UnifiedThemeProvider>
          ),
        },
      },
    }),
    ThemeBlueprint.make({
      name: 'dark',
      params: {
        theme: {
          id: 'dark',
          title: 'Dark',
          variant: 'dark',
          icon: <DarkIcon />,
          Provider: ({ children }) => (
            <UnifiedThemeProvider theme={themes.dark}>
              {children}
            </UnifiedThemeProvider>
          ),
        },
      },
    }),
  ],
});
