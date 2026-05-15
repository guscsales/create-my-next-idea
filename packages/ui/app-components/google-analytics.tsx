import Script from 'next/script';

type GoogleAnalyticsProps = {
  measurementId: string;
};

export function GoogleAnalytics({ measurementId }: GoogleAnalyticsProps) {
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="lazyOnload"
      />
      <Script
        id="google-analytics-gtag"
        strategy="lazyOnload"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: official GA snippet; id from validated env/org
        dangerouslySetInnerHTML={{
          __html: `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${measurementId}');
`.trim()
        }}
      />
    </>
  );
}
