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
import './brand.css';

const fontFamily =
  '"Segoe UI Variable Text", "Segoe UI", "Noto Sans KR", "Apple SD Gothic Neo", -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';

const navigation = {
  background: '#0b1f3a',
  indicator: '#48e6c0',
  color: '#a9bdd6',
  selectedColor: '#ffffff',
  navItem: { hoverBackground: '#16375c' },
  submenu: { background: '#12304f' },
};

// The navy of the logo and the preview images, whatever kind of page it is.
const header = genPageTheme({
  colors: ['#0b1f3a', '#12385d'],
  shape: 'linear-gradient(120deg, transparent 55%, rgb(48 168 255 / 18%))',
});
const pageTheme = Object.fromEntries(
  [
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
  ].map(name => [name, header]),
);

// Surfaces, text and links follow the organization's sites (Azure Engineering Notes).
const light = createUnifiedTheme({
  palette: {
    ...palettes.light,
    primary: { main: '#1759c0' },
    secondary: { main: '#087568' },
    background: { default: '#f8fafc', paper: '#ffffff' },
    text: { primary: '#182230', secondary: '#566578' },
    border: '#dbe2eb',
    link: '#1759c0',
    linkHover: '#0f3f8c',
    tabbar: { indicator: '#1759c0' },
    navigation,
  },
  fontFamily,
  defaultPageTheme: 'home',
  pageTheme,
});

const dark = createUnifiedTheme({
  palette: {
    ...palettes.dark,
    primary: { main: '#9bbcff', contrastText: '#101b2c' },
    secondary: { main: '#7dd6c3', contrastText: '#101b2c' },
    background: { default: '#111720', paper: '#18212d' },
    text: { primary: '#e7edf5', secondary: '#a4b2c6' },
    border: '#2c394b',
    link: '#9bbcff',
    linkHover: '#c5d8ff',
    tabbar: { indicator: '#9bbcff' },
    navigation,
  },
  fontFamily,
  defaultPageTheme: 'home',
  pageTheme,
});

// Same names as the built-in themes, so these replace them.
export const themeModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    ThemeBlueprint.make({
      name: 'light',
      params: {
        theme: {
          id: 'light',
          title: '밝게',
          variant: 'light',
          icon: <LightIcon />,
          Provider: ({ children }) => (
            <UnifiedThemeProvider theme={light}>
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
          title: '어둡게',
          variant: 'dark',
          icon: <DarkIcon />,
          Provider: ({ children }) => (
            <UnifiedThemeProvider theme={dark}>{children}</UnifiedThemeProvider>
          ),
        },
      },
    }),
  ],
});
