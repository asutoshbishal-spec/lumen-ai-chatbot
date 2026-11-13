import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'

const SyntaxHighlighterBlock = ({ language, children, ...props }) => (
  <SyntaxHighlighter
    style={vscDarkPlus}
    language={language}
    PreTag="div"
    className="code-block"
    {...props}
  >
    {children}
  </SyntaxHighlighter>
)

export default SyntaxHighlighterBlock
