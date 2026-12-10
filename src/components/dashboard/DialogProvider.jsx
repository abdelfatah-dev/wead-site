import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';
import Toast from '../ui/Toast.jsx';

// تأكيد وتنبيه موحدان على مستوى التطبيق (بديل window.confirm / window.alert):
//   const { confirm, toast } = useDialogs();
//   if (await confirm({ title, description, confirmLabel })) { ... }
//   toast('تم الحفظ') / toast('تعذر الحفظ', 'error')
const DialogContext = createContext({ confirm: async () => false, toast: () => {} });

export function DialogProvider({ children }) {
  const [request, setRequest] = useState(null);
  const [note, setNote] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setRequest(typeof options === 'string' ? { description: options } : options);
  }), []);
  const close = (value) => {
    resolver.current?.(value);
    resolver.current = null;
    setRequest(null);
  };
  const toast = useCallback((text, type = 'success', options = {}) => {
    const detail = typeof text === 'object' ? text : { text, type, ...options };
    setNote({ ...detail, type: detail.type || 'success', at: Date.now() });
  }, []);
  const clear = useCallback(() => setNote(null), []);
  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <DialogContext.Provider value={value}>
      {children}
      {request && (
        <ConfirmDialog
          title={request.title || 'تأكيد'}
          description={request.description}
          confirmLabel={request.confirmLabel || 'تأكيد'}
          tone={request.tone || 'danger'}
          onConfirm={() => close(true)}
          onCancel={() => close(false)}
        />
      )}
      <Toast toast={note} onDone={clear} />
    </DialogContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useDialogs = () => useContext(DialogContext);
