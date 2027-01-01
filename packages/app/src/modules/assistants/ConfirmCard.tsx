import { useState } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import type {
  ConfirmRequest,
  ConfirmResult,
} from '@internal/plugin-assistant-react';
import Button from '@material-ui/core/Button';
import Paper from '@material-ui/core/Paper';
import TextField from '@material-ui/core/TextField';
import Typography from '@material-ui/core/Typography';
import { portalTranslationRef } from '../language';

/** The portal's own question, in the conversation. A generated screen is in a frame of its own and cannot press it. */
export function ConfirmCard(props: {
  request: ConfirmRequest;
  answer: (result: ConfirmResult) => void;
}) {
  const { request, answer } = props;
  const { t } = useTranslationRef(portalTranslationRef);
  const [typed, setTyped] = useState('');
  const { typeToConfirm } = request;
  const matches = !typeToConfirm || typed.trim() === typeToConfirm;
  return (
    <Paper
      variant="outlined"
      role="group"
      aria-label={request.title}
      style={{ width: '100%', padding: 16, margin: '8px 0' }}
    >
      <Typography variant="subtitle1" component="h3" gutterBottom>
        {request.title}
      </Typography>
      {request.message && (
        <Typography variant="body2" paragraph>
          {request.message}
        </Typography>
      )}
      {request.details && (
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, max-content) 1fr',
            gap: '6px 16px',
            margin: 0,
          }}
        >
          {request.details.map(({ label, value }) => (
            <div key={label} style={{ display: 'contents' }}>
              <dt style={{ opacity: 0.7 }}>{label}</dt>
              <dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {typeToConfirm && (
        <TextField
          fullWidth
          margin="normal"
          value={typed}
          onChange={event => setTyped(event.target.value)}
          label={t('confirm.type', { text: typeToConfirm })}
          inputProps={{ autoComplete: 'off', spellCheck: false }}
        />
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <Button
          variant="contained"
          color="primary"
          disabled={!matches}
          onClick={() => answer({ confirmed: true, typed })}
          style={
            request.danger && matches
              ? { background: '#c0352b', color: '#fff' }
              : undefined
          }
        >
          {request.confirmLabel}
        </Button>
        <Button onClick={() => answer({ confirmed: false, typed: '' })}>
          {t('confirm.cancel')}
        </Button>
      </div>
    </Paper>
  );
}
