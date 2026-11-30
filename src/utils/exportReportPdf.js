import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { withBaselineFix } from './exportPagePdf';

// Turns an off-screen report document into a PDF, one DOM page per PDF page.
//
// The previous export captured the live dashboard as a single tall image and then
// sliced it at fixed page intervals, which cut charts and headings in half and
// reprinted the header on top of the content. Here each [data-report-page] node is
// already exactly one page, so it is captured and placed whole.

const A4 = { width: 210, height: 297 };

// html2canvas rasterises the SVG charts by serialising them, and a webfont that has
// not finished loading falls back to a system face mid-capture.
const waitForFonts = async () => {
    if (typeof document === 'undefined' || !document.fonts) return;
    try {
        await document.fonts.ready;
    } catch {
        // Font loading API unavailable or rejected: the capture still works, it just
        // may fall back for a face that has not landed yet.
    }
};

// Two animation frames: one for React to commit the off-screen tree, one for the
// browser to lay it out and resolve the image and font work it kicked off.
const nextFrame = () =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

// A logo that is still decoding captures as a blank box, and html2canvas will not
// wait for it, so every <img> in the document is settled before the first capture.
const waitForImages = async (node) => {
    const images = [...node.querySelectorAll('img')].filter((img) => !img.complete);
    await Promise.all(images.map((img) => new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
    })));
};

// `page` is the PDF page size in mm. It defaults to A4 portrait; the sentiment deck
// passes a 16:9 landscape slide. Each captured node must have the same aspect ratio.
export const exportReportPdf = async (
    rootNode,
    { fileName = 'report.pdf', scale = 2, onProgress, page = { ...A4, orientation: 'portrait' } } = {}
) => {
    if (!rootNode) throw new Error('exportReportPdf: no report node to capture');

    const pages = [...rootNode.querySelectorAll('[data-report-page="true"]')];
    if (pages.length === 0) throw new Error('exportReportPdf: the report document rendered no pages');

    // A webfont is only requested once laid-out text uses it, so let the document lay
    // out first; otherwise fonts.ready can resolve before the request has started.
    await nextFrame();
    await waitForFonts();
    await waitForImages(rootNode);
    await nextFrame();

    const format = [page.width, page.height];
    const pdf = new jsPDF({ orientation: page.orientation, unit: 'mm', format, compress: true });

    for (let index = 0; index < pages.length; index += 1) {
        onProgress?.({ page: index + 1, total: pages.length });

        // Without the baseline fix every line of text is drawn a few pixels low and
        // clipped at the bottom of its box (see withBaselineFix).
        const canvas = await withBaselineFix(() => html2canvas(pages[index], {
            scale,
            useCORS: true,
            backgroundColor: '#FFFFFF',
            logging: false,
            imageTimeout: 15000,
        }));

        // JPEG at high quality keeps a multi-page deck emailable; PNG pushed the same
        // report past 20MB, which several mail clients reject outright.
        const image = canvas.toDataURL('image/jpeg', 0.94);

        if (index > 0) pdf.addPage(format, page.orientation);
        pdf.addImage(image, 'JPEG', 0, 0, page.width, page.height, undefined, 'FAST');
    }

    pdf.save(fileName);
    return { pages: pages.length };
};

export default exportReportPdf;
