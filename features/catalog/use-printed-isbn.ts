import { useEffect, useRef, useState } from "react";
import { type PrintedIsbnReader, openPrintedIsbnReader } from "@/features/catalog/printed-isbn-reader";

export type PrintedIsbnState = "off" | "loading" | "on" | "failed";

/** Switches the camera between barcodes and the ISBN printed on a book or manga. */
export function usePrintedIsbn() {
  const [state, setState] = useState<PrintedIsbnState>("off");
  const [reader, setReader] = useState<PrintedIsbnReader | null>(null);
  const readerRef = useRef<PrintedIsbnReader | null>(null);
  // Bumped when it's turned on or off, so a download that ends late can tell it's stale.
  const sessionRef = useRef(0);

  function close() {
    sessionRef.current++;
    readerRef.current?.close();
    readerRef.current = null;
  }

  function turnOff() {
    close();
    setReader(null);
    setState("off");
  }

  async function turnOn() {
    const session = ++sessionRef.current;
    setState("loading");
    try {
      const opened = await openPrintedIsbnReader();
      if (session !== sessionRef.current) {
        opened.close();
        return;
      }
      readerRef.current = opened;
      setReader(opened);
      setState("on");
    } catch (error) {
      console.warn("Couldn't load text recognition", error);
      if (session === sessionRef.current) setState("failed");
    }
  }

  useEffect(() => close, []);

  return { state, reader, turnOn: () => void turnOn(), turnOff };
}
