import { ComponentProps } from 'react';
import { SignInPage } from '@backstage/core-components';
import {
  createFrontendModule,
  githubAuthApiRef,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { SignInPageBlueprint } from '@backstage/plugin-app-react';
import Button from '@material-ui/core/Button';
import { makeStyles } from '@material-ui/core/styles';
import { PANEL } from '../brand/panel';
import { PortalBlocks } from '../cover/Drawing';
import { portalTranslationRef, useLanguage } from '../language';
import { LogoFull } from '../nav/LogoFull';

const useStyles = makeStyles(theme => ({
  // The page inside keeps its own layout; this is what shows behind it
  root: {
    color: theme.palette.text.primary,
    background: PANEL[theme.palette.type],
    // Its title is the one in app-config.yaml, in one language
    '& header': { display: 'none' },
  },
  name: { margin: 0, padding: theme.spacing(3), lineHeight: 1 },
  language: {
    position: 'fixed',
    top: theme.spacing(2),
    right: theme.spacing(2),
    zIndex: 1,
  },
  mark: {
    position: 'fixed',
    right: '6vw',
    bottom: '8vh',
    [theme.breakpoints.down('sm')]: { display: 'none' },
  },
}));

export const PortalSignInPage = ({
  onSignInSuccess,
}: Pick<ComponentProps<typeof SignInPage>, 'onSignInSuccess'>) => {
  const classes = useStyles();
  const { t } = useTranslationRef(portalTranslationRef);
  const { other, otherName, switchToOther } = useLanguage();
  return (
    <div className={classes.root}>
      <div className={classes.mark}>
        <PortalBlocks width="min(40vw, 560px)" />
      </div>
      <h1 className={classes.name}>
        <LogoFull />
      </h1>
      <Button lang={other} className={classes.language} onClick={switchToOther}>
        {otherName}
      </Button>
      <SignInPage
        onSignInSuccess={onSignInSuccess}
        title={t('siteName')}
        align="center"
        provider={{
          id: 'github-auth-provider',
          title: 'GitHub',
          message: t('signIn'),
          apiRef: githubAuthApiRef,
        }}
      />
    </div>
  );
};

const signInPage = SignInPageBlueprint.make({
  params: { loader: async () => PortalSignInPage },
});

export const signInModule = createFrontendModule({
  pluginId: 'app',
  extensions: [signInPage],
});
