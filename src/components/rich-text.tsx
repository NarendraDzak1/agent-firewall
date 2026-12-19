/**
 * Menampilkan balasan agen AI. Model kadang memakai format markdown sederhana
 * (**tebal**, `kode`), jadi kedua format itu ditampilkan rapi alih-alih tanda bintang mentah.
 * Sengaja tidak memakai HTML mentah (dangerouslySetInnerHTML): teks dari model tetap
 * diperlakukan sebagai teks biasa, aman dari injeksi HTML.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
        if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={i} className="font-mono text-[0.92em]">{part.slice(1, -1)}</code>;
        return part;
      })}
    </>
  );
}
