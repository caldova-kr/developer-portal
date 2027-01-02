import { useTranslationRef } from '@backstage/frontend-plugin-api';
import {
  ImportInfoCard,
  ImportStepper,
} from '@backstage/plugin-catalog-import';
import { Container, Text } from '@backstage/ui';
import { portalTranslationRef } from '../language';
import { References } from './References';
import './register.css';

/** Both ways to get something into the catalog: an address is enough for some, and others need a file. */
export const RegisterPage = () => {
  const { t } = useTranslationRef(portalTranslationRef);
  return (
    <Container>
      <References />
      <section className="portal-register" aria-labelledby="register-file">
        <Text as="h2" variant="title-small" weight="bold" id="register-file">
          {t('references.file')}
        </Text>
        <Text as="p" color="secondary">
          {t('references.fileLead')}
        </Text>
        <div className="portal-register-file">
          <ImportStepper />
          <ImportInfoCard />
        </div>
      </section>
    </Container>
  );
};
