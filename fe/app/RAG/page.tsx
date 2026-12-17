"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import styles from "./rag.module.css";

type DocumentInfo = { id: number; title: string; source_type: "text" | "json"; chunk_count: number };
type Chunk = { chunk_index: number; content: string };
type Source = Chunk & { document_id: number; title: string; similarity: number };
type Answer = { answer: string; sources: Source[] };
type Turn = { question: string; result?: Answer; error?: string };

const api = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8888").replace(/\/$/, "") + "/api/v1/rag";

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(api + path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    throw new Error(payload.errors?.[0]?.message || payload.message || "Yêu cầu thất bại.");
  }
  return payload.data;
}

function errorText(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
    ? error.message : "Không kết nối được với FastAPI. Kiểm tra địa chỉ API và thử lại.";
}

function DocumentRow({ doc }: { doc: DocumentInfo }) {
  const [chunks, setChunks] = useState<Chunk[]>();
  const [error, setError] = useState("");
  return (
    <details onToggle={async event => {
      if (!event.currentTarget.open || chunks) return;
      setError("");
      try {
        setChunks(await request<Chunk[]>("/documents/" + doc.id + "/chunks"));
      } catch (err) { setError(errorText(err)); }
    }}>
      <summary>{doc.title} <small>{doc.source_type.toUpperCase()} · {doc.chunk_count} chunk</small></summary>
      {error ? <p role="alert">{error}</p> : chunks?.map(chunk =>
        <p className={styles.chunk} key={chunk.chunk_index}><b>#{chunk.chunk_index + 1}</b> {chunk.content}</p>
      ) ?? "Đang tải…"}
    </details>
  );
}

export default function RagPage() {
  const [docs, setDocs] = useState<DocumentInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [format, setFormat] = useState<"text" | "json">("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const thread = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const asking = !!last && !last.result && !last.error;

  useEffect(() => {
    let active = true;
    request<DocumentInfo[]>("/documents")
      .then(data => { if (active) setDocs(data); })
      .catch(err => { if (active) setLoadError(errorText(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [turns]);

  async function ingest(event: FormEvent) {
    event.preventDefault();
    if (saving || loading) return;
    setError("");
    setNotice("");
    if (format === "json") {
      try {
        const data = JSON.parse(content);
        if (!data || typeof data !== "object" || !Object.keys(data).length) throw new Error();
      } catch {
        setError("Hãy nhập một object hoặc mảng JSON hợp lệ, có dữ liệu.");
        return;
      }
    }
    setSaving(true);
    try {
      const doc = await request<DocumentInfo>("/ingest", { title, source_type: format, content });
      setDocs(current => [doc, ...current]);
      setNotice("Đã lưu “" + doc.title + "” · " + doc.chunk_count + " chunk");
      setContent("");
      setTitle("");
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || asking) return;
    setQuestion("");
    setTurns([...turns, { question: text }]);
    try {
      const result = await request<Answer>("/chat", { question: text });
      setTurns([...turns, { question: text, result }]);
    } catch (err) {
      setTurns([...turns, { question: text, error: errorText(err) }]);
      setQuestion(text);
    }
  }

  return (
    <main className={styles.page} lang="vi">
      <title>RAG Playground · CycleGo</title>
      <header className={styles.header}>
        <span className={styles.brand}>Cycle<span>Go</span></span>
        <h1>RAG Playground</h1>
      </header>
      <div className={styles.grid}>
        <section className={styles.library}>
          <h2>Nạp tài liệu</h2>
          <form onSubmit={ingest}>
            <label>Tên tài liệu<input required maxLength={200} value={title} disabled={saving}
              onChange={e => setTitle(e.target.value)} placeholder="Ví dụ: Bảng size Trail X1" /></label>
            <div className={styles.mode}>
              <label htmlFor="content">Nội dung</label>
              <div>{(["text", "json"] as const).map(type =>
                <button type="button" key={type} aria-pressed={format === type} disabled={saving}
                  onClick={() => { setFormat(type); setError(""); }}>{type === "text" ? "Text" : "JSON"}</button>
              )}</div>
            </div>
            <textarea id="content" required maxLength={100000} value={content} disabled={saving}
              onChange={e => setContent(e.target.value)}
              placeholder={format === "text" ? "Dán nội dung tài liệu vào đây…" : '[{"name": "Trail X1", "size": "M"}]'} />
            <button className={styles.primary} disabled={loading || saving || !title.trim() || !content.trim()}>
              {saving ? "Đang tạo embedding…" : "Nạp dữ liệu"}</button>
            {error && <p role="alert">{error}</p>}
            {notice && <p role="status">{notice}</p>}
          </form>
          <div className={styles.documents}>
            <h2>Tài liệu đã nạp <small>{docs.length}</small></h2>
            {loading ? <p>Đang tải…</p> : loadError ? <p role="alert">{loadError} Tải lại trang để thử lại.</p>
              : !docs.length && <p>Chưa có tài liệu.</p>}
            {docs.map(doc => <DocumentRow key={doc.id} doc={doc} />)}
          </div>
        </section>
        <section className={styles.chat}>
          <h2>Hỏi đáp <small>Gemini</small></h2>
          <div ref={thread} className={styles.thread} role="log" aria-label="Hội thoại">
            {!turns.length && <div className={styles.empty}>
              <svg width="88" height="60" viewBox="0 0 88 60" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="18" cy="40" r="14"/><circle cx="70" cy="40" r="14"/>
                <path d="M18 40 32 18h26L42 40H18m24 0L29 11m-7 0h13m35 29L54 6h10q8 0 5 7"/>
              </svg>
              <h3>Hỏi CycleGo về tài liệu của bạn</h3>
              <p>{docs.length ? "Mở nguồn dưới câu trả lời để đối chiếu từng đoạn." : "Nạp tài liệu đầu tiên để bắt đầu hỏi đáp."}</p>
            </div>}
            {turns.map(({ question, result, error }, index) =>
              <article key={index}>
                <p className={styles.question}>{question}</p>
                {error ? <p role="alert">{error}</p> : !result ? <p>Đang tìm câu trả lời…</p> : <>
                  <p className={styles.answer}>{result.answer}</p>
                  {!!result.sources.length && <details>
                    <summary>Nguồn truy xuất ({result.sources.length})</summary>
                    {result.sources.map((source, i) => <div key={i} className={styles.chunk}>
                      <b>[{i + 1}] {source.title} · #{source.chunk_index + 1}</b>
                      <p>Độ tương đồng cosine {source.similarity.toFixed(3)}</p>{source.content}
                    </div>)}
                  </details>}
                </>}
              </article>
            )}
          </div>
          <form className={styles.composer} onSubmit={ask}>
            <input aria-label="Câu hỏi" value={question} onChange={e => setQuestion(e.target.value)}
              maxLength={2000} disabled={asking} placeholder="Đặt câu hỏi về tài liệu…" />
            <button className={styles.primary} disabled={!question.trim() || asking || !docs.length}>Gửi ↑</button>
          </form>
        </section>
      </div>
    </main>
  );
}
