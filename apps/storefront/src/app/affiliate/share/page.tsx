import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { CopyButton, PageTitle, WhatsAppButton } from '@/components/affiliate/ui';
import { linkTo, requireAffiliate } from '@/lib/affiliate';
import { getStoreConfig } from '@/lib/store';
import { LinkMaker } from './LinkMaker';

export const metadata: Metadata = { title: 'Share' };

export default async function SharePage() {
  const { me } = await requireAffiliate();
  const config = await getStoreConfig();
  const link = await linkTo(me);
  const [qr, materials] = await Promise.all([
    QRCode.toDataURL(link, { width: 640, margin: 2 }),
    Promise.all(me.program.panel.materials.map(async (m) => ({ ...m, link: await linkTo(me, m.path) }))),
  ]);

  return (
    <>
      <PageTitle title="Share" note={`Every link carries your code, ${me.affiliate.code}.`} />
      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <LinkMaker home={link} code={me.affiliate.code} brand={config?.name ?? 'the shop'} />
        <section className="panel-card flex flex-col items-center gap-3 text-center">
          <img src={qr} alt="QR code that opens your link" className="size-40" />
          <a href={qr} download={`${me.affiliate.code}-qr.png`} className="btn-panel-quiet">
            Download QR code
          </a>
        </section>
      </div>

      {materials.length > 0 && (
        <>
          <h2 className="mt-10 mb-4 font-display text-2xl">Ready-made posts</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {materials.map((m, i) => {
              const text = [m.caption, m.link].filter(Boolean).join('\n\n');
              return (
                <article key={`${m.title}-${i}`} className="panel-card flex flex-col overflow-hidden p-0! sm:p-0!">
                  {m.imageUrl && (
                    <img src={m.imageUrl} alt={m.title} loading="lazy" className="aspect-square w-full object-cover" />
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-semibold">{m.title}</h3>
                    {m.caption && <p className="mt-1.5 text-sm whitespace-pre-line text-stone-600">{m.caption}</p>}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      <CopyButton text={text} label="Copy text and link" className="btn-panel" />
                      <WhatsAppButton text={text} />
                      {m.imageUrl && (
                        <a href={m.imageUrl} download target="_blank" rel="noreferrer" className="btn-panel-quiet">
                          Save picture
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
