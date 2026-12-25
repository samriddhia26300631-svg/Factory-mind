import Link from "next/link";
export const metadata = { title: "Asset credits | FactoryMind" };
export default function Credits() {
  return <main className="credits-page section-wrap"><Link className="text-link" href="/">← FactoryMind</Link><p className="eyebrow">ASSET CREDITS</p><h1>Made with care.</h1><h2>Industrial photography</h2><p>Worker photograph by Annushka Ahuja, used under the Pexels license. The person pictured does not endorse FactoryMind.</p><p><a className="text-link" href="https://www.pexels.com/photo/man-using-machinery-in-a-factory-8113775/">Original photo ↗</a></p><p><a className="text-link" href="https://www.pexels.com/license/">Pexels license ↗</a></p><h2>Factory model and illustrations</h2><p>Procedural architectural factory geometry, 2D plans and diagrams were created for FactoryMind. They are illustrative and are not engineering drawings.</p><h2>Fonts and icons</h2><p>Manrope, Inter and Noto Sans Devanagari are locally bundled through Fontsource under their included open font licenses. Icons use Lucide under the ISC license. Library and font license files are included in the installed packages.</p></main>;
}

