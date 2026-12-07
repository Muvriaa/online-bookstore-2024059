import { useState } from "react";

type Props = {
  busy: boolean;
  onSearch: (
    q: string,
    mode: "like" | "fts",
  ) => Promise<void>;
};

export function KeywordSearch({ busy, onSearch }: Props) {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"like" | "fts">("like");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void onSearch(q, mode);
      }}
    >
      <label>
        Search
        <input
          value={q}
          disabled={busy}
          onChange={(event) => setQ(event.target.value)}
          placeholder="database"
        />
      </label>

      <label>
        Search mode
        <select
          value={mode}
          disabled={busy}
          onChange={(event) =>
            setMode(event.target.value === "fts" ? "fts" : "like")
          }
        >
          <option value="like">SQL Search</option>
          <option value="fts">Full-Text Search</option>
        </select>
      </label>

      <button disabled={busy} type="submit">
        Search
      </button>
    </form>
  );
}
