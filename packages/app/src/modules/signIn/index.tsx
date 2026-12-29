import { ComponentProps } from 'react';
import { SignInPage } from '@backstage/core-components';
import {
  createFrontendModule,
  githubAuthApiRef,
} from '@backstage/frontend-plugin-api';
import { SignInPageBlueprint } from '@backstage/plugin-app-react';
import { makeStyles } from '@material-ui/core/styles';
import { GLOW } from '../brand/glow';
import { LogoMark, SITE_NAME } from '../brand/Logo';

const useStyles = makeStyles(theme => ({
  // The page inside keeps its own layout; this is what shows behind it
  root: {
    color: theme.palette.text.primary,
    background: GLOW[theme.palette.type],
    '& header': { background: 'none' },
  },
  mark: {
    position: 'fixed',
    right: '6vw',
    bottom: '8vh',
    opacity: 0.9,
    [theme.breakpoints.down('sm')]: { display: 'none' },
  },
}));

export const PortalSignInPage = ({
  onSignInSuccess,
}: Pick<ComponentProps<typeof SignInPage>, 'onSignInSuccess'>) => {
  const classes = useStyles();
  return (
    <div className={classes.root}>
      <div className={classes.mark}>
        <LogoMark size={260} />
      </div>
      <SignInPage
        onSignInSuccess={onSignInSuccess}
        title={SITE_NAME}
        align="center"
        provider={{
          id: 'github-auth-provider',
          title: 'GitHub',
          message: 'caldova-kr 조직 구성원만 로그인할 수 있습니다.',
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
