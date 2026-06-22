import Script from "next/script";

/**
 * GA4 / Microsoft Clarity の埋め込み。
 *
 * 環境変数:
 * - NEXT_PUBLIC_GA_MEASUREMENT_ID: GA4 ID（例: G-XXXXXXXXXX）。未設定時はGAを読まない。
 * - NEXT_PUBLIC_CLARITY_PROJECT_ID: Clarity Project ID。未設定時はClarityを読まない。
 *
 * いずれも production / preview 等でのみ有効化したい場合は
 * Vercel の環境変数で「Production のみ」に設定する想定。
 */
export function Analytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;

  return (
    <>
      {gaId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${gaId}', {
                send_page_view: true,
                anonymize_ip: true,
              });
            `}
          </Script>
        </>
      )}

      {clarityId && (
        <Script id="ms-clarity-init" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "${clarityId}");
          `}
        </Script>
      )}
    </>
  );
}
