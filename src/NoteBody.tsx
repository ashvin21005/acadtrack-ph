import Markdown from "react-markdown";
import gfm from "remark-gfm";

export default function NoteBody({ text }: { text: string }) {
  return (
    <div className="md">
      <Markdown remarkPlugins={[gfm]} skipHtml components={{ img: () => null }}>
        {text}
      </Markdown>
    </div>
  );
}
