import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>LegalEYEZ — Emergency Legal Triage & Document Verification</title>
        <meta
          name="description"
          content="Mobile-first Indian emergency legal triage and correspondence verification tool. Information and triage only — not legal advice."
        />
        <ScrollViewStyleReset />
      </head>
      <body style={{ overflowX: 'hidden', backgroundColor: '#F5F6F8', margin: 0 }}>
        {children}
      </body>
    </html>
  );
}
