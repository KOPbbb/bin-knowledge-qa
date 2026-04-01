def chunk_text(text: str, max_chars: int, overlap: int) -> list[str]:
    t = (text or "").strip()
    if not t:
        return []
    max_chars = max(200, min(max_chars, 2000))
    overlap = max(0, min(overlap, max_chars // 2))
    chunks: list[str] = []
    i = 0
    n = len(t)
    while i < n:
        end = min(i + max_chars, n)
        chunk = t[i:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= n:
            break
        i = max(0, end - overlap)
    return chunks

