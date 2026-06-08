import React, { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Printer, FileText, Share2 } from "lucide-react";
import html2pdf from "html2pdf.js";
import { fmtMoney, fmtNumber, fmtDate } from "@/lib/api";

// ============================================================
// Helpers (module scope — keeps component body small and testable)
// ============================================================

const TICKET_PRINT_CSS = `
  @page { size: 80mm auto; margin: 0; }
  body { width: 80mm; margin: 0; padding: 4mm; font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: #000; background: #fff; }
  .center { text-align: center; }
  .right  { text-align: right; }
  h1 { font-size: 14px; margin: 0 0 2mm; font-family: 'Chivo', sans-serif; }
  hr { border: none; border-top: 1px dashed #000; margin: 2mm 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1px 0; vertical-align: top; }
  .small { font-size: 10px; }
  .bold { font-weight: 700; }
  .total { font-size: 14px; }
`;

const PDF_OPTS = (folio, modeSuffix = "") => ({
  margin: [4, 4, 4, 4],
  filename: `Ticket_${folio}${modeSuffix ? "_" + modeSuffix : ""}.pdf`,
  image: { type: "jpeg", quality: 0.95 },
  html2canvas: { scale: 3, backgroundColor: "#ffffff" },
  jsPDF: { unit: "mm", format: [80, 297], orientation: "portrait" },
});

/**
 * Open a new window and print the given DOM node safely, without document.write().
 * We clone the already React-rendered DOM (React auto-escapes) and build the window
 * using createElement + textContent, avoiding HTML string injection.
 */
function printNode(node, title) {
  const w = window.open("", "_blank", "width=420,height=620");
  if (!w || !node) return;
  const doc = w.document;
  doc.title = String(title || "Ticket");
  const style = doc.createElement("style");
  style.textContent = TICKET_PRINT_CSS; // textContent is safe (no HTML parsing)
  doc.head.appendChild(style);
  const clone = node.cloneNode(true);
  doc.body.appendChild(clone);
  // Give the browser a tick to lay out, then print.
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } catch (err) {
      console.error("Print failed:", err);
    }
  }, 250);
}

async function generatePdfBlob(node, folio, modeSuffix) {
  return html2pdf().set(PDF_OPTS(folio, modeSuffix)).from(node).outputPdf("blob");
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function groupItemsByProduct(items) {
  const acc = {};
  for (const it of items) {
    const key = it.producto_id;
    if (!acc[key]) {
      acc[key] = {
        producto_id: key,
        cantidad_kilos: 0,
        cantidad_piezas: 0,
        cantidad_cajas: 0,
        subtotal: 0,
        precio_unitario: it.precio_unitario,
      };
    }
    acc[key].cantidad_kilos  += it.cantidad_kilos  || 0;
    acc[key].cantidad_piezas += it.cantidad_piezas || 0;
    acc[key].cantidad_cajas  += it.cantidad_cajas  || 0;
    acc[key].subtotal        += it.subtotal        || 0;
  }
  return Object.values(acc);
}

// ============================================================
// Sub-components
// ============================================================

function ItemRowDetallado({ item, position, producto }) {
  return (
    <>
      <tr>
        <td colSpan={2} className="bold">{producto?.nombre || item.producto_id.slice(0, 8)}</td>
      </tr>
      <tr>
        <td className="small">
          {item.cantidad_kilos > 0  && <>kg {fmtNumber(item.cantidad_kilos, 3)} </>}
          {item.cantidad_piezas > 0 && <>pz {fmtNumber(item.cantidad_piezas, 0)} </>}
          {item.cantidad_cajas > 0  && <>cj {fmtNumber(item.cantidad_cajas, 0)} </>}
          × {fmtMoney(item.precio_unitario)}
        </td>
        <td className="right bold">{fmtMoney(item.subtotal)}</td>
      </tr>
    </>
  );
}

function ItemRowAgrupado({ group, producto }) {
  return (
    <>
      <tr>
        <td colSpan={2} className="bold">{producto?.nombre || group.producto_id.slice(0, 8)}</td>
      </tr>
      <tr>
        <td className="small">{producto?.codigo}</td>
        <td className="right small">{fmtMoney(group.precio_unitario)}/u</td>
      </tr>
      <tr>
        <td className="small">
          {group.cantidad_kilos > 0  && <>kg {fmtNumber(group.cantidad_kilos, 3)} </>}
          {group.cantidad_piezas > 0 && <>pz {fmtNumber(group.cantidad_piezas, 0)} </>}
          {group.cantidad_cajas > 0  && <>cj {fmtNumber(group.cantidad_cajas, 0)}</>}
        </td>
        <td className="right bold">{fmtMoney(group.subtotal)}</td>
      </tr>
    </>
  );
}

function TicketPaper({ venta, mode, items, grouped, productMap, innerRef }) {
  return (
    <div
      className="bg-white dark:bg-white text-black border border-zinc-300 rounded-md mx-auto"
      style={{ width: "80mm", padding: "4mm", fontFamily: "'IBM Plex Mono', monospace", fontSize: "11px" }}
    >
      <div ref={innerRef}>
        <div className="center">
          <h1 style={{ fontSize: "14px", margin: 0, fontFamily: "'Chivo', sans-serif" }}>VentasPOS</h1>
          <div className="small">Punto de Venta</div>
        </div>
        <hr style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
        <div className="small">
          <div><b>Folio:</b> {venta.folio}</div>
          <div><b>Fecha:</b> {fmtDate(venta.created_at)}</div>
          <div><b>Cliente:</b> {venta.cliente_nombre || "Público en general"}</div>
          <div><b>Vendedor:</b> {venta.created_by_name || "—"}</div>
          <div><b>Modo:</b> {mode === "detallado" ? "Detallado" : "Agrupado por producto"}</div>
        </div>
        <hr style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {mode === "agrupado"
              ? grouped.map((g) => (
                  <ItemRowAgrupado key={g.producto_id} group={g} producto={productMap[g.producto_id]} />
                ))
              : items.map((it, i) => (
                  <ItemRowDetallado
                    key={`${it.producto_id}-${i}`}
                    item={it}
                    position={i}
                    producto={productMap[it.producto_id]}
                  />
                ))}
          </tbody>
        </table>
        <hr style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
        <table style={{ width: "100%" }}>
          <tbody>
            <tr>
              <td className="bold">Productos</td>
              <td className="right">{items.length}</td>
            </tr>
            <tr>
              <td className="bold" style={{ fontSize: "14px" }}>TOTAL</td>
              <td className="right bold" style={{ fontSize: "14px" }}>{fmtMoney(venta.total)}</td>
            </tr>
          </tbody>
        </table>
        <hr style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
        <div className="small">
          <div className="bold" style={{ marginBottom: "1mm" }}>PAGO</div>
          <div>
            {venta.metodo_pago.toUpperCase()} — {fmtMoney(venta.total)}
            {venta.referencia_pago ? <div>Ref: {venta.referencia_pago}</div> : null}
          </div>
        </div>
        <hr style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
        <div className="center small">
          ¡Gracias por su compra!
          {venta.status === "cancelada" && <><br /><b>** TICKET CANCELADO **</b></>}
        </div>
      </div>
    </div>
  );
}

function TicketActions({ onPrint, onDownload, onShare }) {
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      <Button onClick={onPrint} className="flex-1 bg-[#0047FF] hover:bg-[#0035CC] text-white" data-testid="ticket-print-btn">
        <Printer className="h-4 w-4 mr-2" /> Imprimir
      </Button>
      <Button variant="outline" onClick={onDownload} className="flex-1" data-testid="ticket-pdf-btn">
        <FileText className="h-4 w-4 mr-2" /> PDF
      </Button>
      <Button variant="outline" onClick={onShare} className="flex-1" data-testid="ticket-share-btn">
        <Share2 className="h-4 w-4 mr-2" /> Compartir
      </Button>
    </div>
  );
}

// ============================================================
// Main component
// ============================================================

/**
 * Sales ticket optimized for 80mm thermal printer.
 * Modes: 'detallado' (line-by-line) | 'agrupado' (consolidated by product).
 */
export default function TicketSale({ open, onClose, venta, productos = [] }) {
  const [mode, setMode] = useState("detallado");
  const ticketRef = useRef(null);

  const productMap = useMemo(() => {
    const m = {};
    for (const p of productos) m[p.id] = p;
    return m;
  }, [productos]);

  const items = venta?.items || [];
  const grouped = useMemo(() => groupItemsByProduct(items), [items]);

  if (!venta) return null;

  const handlePrint = () => printNode(ticketRef.current, `Ticket ${venta.folio}`);

  const handleDownload = async () => {
    if (!ticketRef.current) return;
    try {
      const blob = await generatePdfBlob(ticketRef.current, venta.folio, mode);
      downloadBlob(blob, `Ticket_${venta.folio}_${mode}.pdf`);
    } catch (err) {
      console.error("PDF download failed:", err);
    }
  };

  const handleShare = async () => {
    if (!ticketRef.current) return;
    try {
      const blob = await generatePdfBlob(ticketRef.current, venta.folio);
      const file = new File([blob], `Ticket_${venta.folio}.pdf`, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Ticket ${venta.folio}`, text: "Ticket de venta" });
      } else {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (err) {
      console.error("Share failed:", err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Ticket {venta.folio}</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("detallado")}
            className={`flex-1 h-9 rounded-md border text-sm font-medium ${mode === "detallado" ? "bg-[#0047FF] border-[#0047FF] text-white" : "border-zinc-200 dark:border-zinc-700"}`}
            data-testid="ticket-mode-detallado"
          >
            Detallado
          </button>
          <button
            type="button"
            onClick={() => setMode("agrupado")}
            className={`flex-1 h-9 rounded-md border text-sm font-medium ${mode === "agrupado" ? "bg-[#0047FF] border-[#0047FF] text-white" : "border-zinc-200 dark:border-zinc-700"}`}
            data-testid="ticket-mode-agrupado"
          >
            Agrupado
          </button>
        </div>

        <div className="bg-white dark:bg-white rounded-md p-2">
          <TicketPaper
            venta={venta}
            mode={mode}
            items={items}
            grouped={grouped}
            productMap={productMap}
            innerRef={ticketRef}
          />
        </div>

        <TicketActions
          onPrint={handlePrint}
          onDownload={handleDownload}
          onShare={handleShare}
        />
      </DialogContent>
    </Dialog>
  );
}
