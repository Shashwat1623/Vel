import { Trash2 } from 'lucide-react';

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  title?: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  isOpen,
  title = 'Delete?',
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onCancel,
  onConfirm
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-lg w-full max-w-sm shadow-xl border border-slate-200 dark:border-slate-800 text-center">
        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4 text-red-600 dark:text-red-400">
          <Trash2 className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{title}</h3>

        {description && <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">{description}</p>}

        <div className="flex gap-3 justify-center">
          <button onClick={onCancel} className="btn btn-ghost">
            {cancelLabel}
          </button>
          <button onClick={onConfirm} className="btn bg-red-600 hover:bg-red-700 text-white border-transparent">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
