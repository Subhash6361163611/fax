import styles from './Loader.module.css';

type LoaderProps = {
  message?: string;
  inline?: boolean;
};

export default function Loader({ message, inline }: LoaderProps) {
  return (
    <div className={`${styles.wrapper} ${inline ? styles.inline : ''}`} role="status" aria-live="polite">
      <div className={styles.spinner} aria-hidden />
      {message && <span>{message}</span>}
    </div>
  );
}
