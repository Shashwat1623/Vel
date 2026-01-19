import './AppLoader.css';

interface AppLoaderProps {
  fullscreen?: boolean;
}

export default function AppLoader({ fullscreen = true }: AppLoaderProps) {
  const Wrapper = fullscreen ? 'div' : 'span';

  return (
    <Wrapper className={fullscreen ? 'app-loader-wrapper' : 'app-loader-inline'} aria-busy="true" aria-live="polite">
      <div className="google-loader">
        <span />
        <span />
        <span />
        <span />
      </div>
    </Wrapper>
  );
}
