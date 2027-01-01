import { useCallback, useRef, useState } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import Button from '@material-ui/core/Button';
import Dialog from '@material-ui/core/Dialog';
import DialogActions from '@material-ui/core/DialogActions';
import DialogContent from '@material-ui/core/DialogContent';
import DialogTitle from '@material-ui/core/DialogTitle';
import TextField from '@material-ui/core/TextField';
import Typography from '@material-ui/core/Typography';
import type {
  ConfirmRequest,
  ConfirmResult,
} from '@internal/plugin-assistant-react';
import { collapseScreens } from '@internal/plugin-screens';
import { assistantTranslationRef } from './translation';

type Pending = {
  request: ConfirmRequest;
  answer: (result: ConfirmResult) => void;
};

/** The portal's own question before something is made or deleted, one at a time. */
export function useConfirm() {
  const { t } = useTranslationRef(assistantTranslationRef);
  const [queue, setQueue] = useState<Pending[]>([]);
  const [typed, setTyped] = useState('');
  const current = queue[0];

  const confirm = useCallback((request: ConfirmRequest) => {
    collapseScreens(); // an enlarged screen would lie on top of the dialog
    return new Promise<ConfirmResult>(answer =>
      setQueue(waiting => [...waiting, { request, answer }]),
    );
  }, []);

  // The content stays while the dialog fades out.
  const last = useRef<ConfirmRequest>();
  if (current) last.current = current.request;
  const request = last.current;

  const close = (confirmed: boolean) => {
    current?.answer({ confirmed, typed });
    setTyped('');
    setQueue(waiting => waiting.slice(1));
  };
  const matches =
    !request?.typeToConfirm || typed.trim() === request.typeToConfirm;

  const dialog = (
    <Dialog
      open={Boolean(current)}
      onClose={() => close(false)}
      fullWidth
      maxWidth="sm"
      aria-labelledby="assistant-confirm-title"
    >
      <DialogTitle id="assistant-confirm-title">{request?.title}</DialogTitle>
      <DialogContent>
        {request?.message && (
          <Typography paragraph>{request.message}</Typography>
        )}
        {request?.details && (
          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: 'max-content 1fr',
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
        {request?.typeToConfirm && (
          <TextField
            fullWidth
            margin="normal"
            value={typed}
            onChange={event => setTyped(event.target.value)}
            label={t('typeToContinue', { text: request.typeToConfirm })}
            inputProps={{ autoComplete: 'off', spellCheck: false }}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(false)}>{t('cancel')}</Button>
        <Button
          variant="contained"
          color="primary"
          disabled={!matches}
          onClick={() => close(true)}
          style={
            request?.danger && matches
              ? { background: '#c0352b', color: '#fff' }
              : undefined
          }
        >
          {request?.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
  /** Answers everything that is waiting with no. */
  const declineAll = useCallback(() => {
    setTyped('');
    setQueue(waiting => {
      waiting.forEach(({ answer }) => answer({ confirmed: false, typed: '' }));
      return [];
    });
  }, []);
  return { confirm, declineAll, dialog };
}
