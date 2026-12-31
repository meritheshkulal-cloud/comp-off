import { useState } from 'react';
import { Copy, Check, Download, AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { WorkflowIssue } from '@/src/types/workflow';
import { downloadYamlFile, sanitizeFileName } from '@/src/lib/yamlGenerator';

interface YamlPreviewPanelProps {
  yaml: string;
  fileName: string;
  issues: WorkflowIssue[];
  onCopy?: () => void;
}

function renderHighlightedLine(line: string) {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return <span className="text-slate-400 italic">{line}</span>;
  }

  // Match optional leading spaces + optional "- " + key + ":" + value
  const kvMatch = /^(\s*(?:-\s+)?)([A-Za-z0-9_.-]+)(:)(\s*)(.*)$/.exec(line);
  if (kvMatch) {
    const [, prefix, key, colon, space, value] = kvMatch;
    return (
      <>
        <span className="text-slate-500">{prefix}</span>
        <span className="text-sky-300">{key}</span>
        <span className="text-slate-400">{colon}</span>
        <span>{space}</span>
        {renderHighlightedValue(value)}
      </>
    );
  }

  const listItemMatch = /^(\s*-\s+)(.*)$/.exec(line);
  if (listItemMatch) {
    const [, bullet, rest] = listItemMatch;
    return (
      <>
        <span className="text-slate-400">{bullet}</span>
        {renderHighlightedValue(rest)}
      </>
    );
  }

  return <span className="text-emerald-200">{line}</span>;
}

function renderHighlightedValue(value: string) {
  if (!value) return null;
  if (value.includes('${{')) {
    return <span className="text-amber-300">{value}</span>;
  }
  if (/^(true|false)$/i.test(value.trim())) {
    return <span className="text-violet-300">{value}</span>;
  }
  if (/^\d+$/.test(value.trim())) {
    return <span className="text-orange-300">{value}</span>;
  }
  if (value.trim() === '|') {
    return <span className="text-slate-300">{value}</span>;
  }
  return <span className="text-emerald-300">{value}</span>;
}

export function YamlPreviewPanel({ yaml, fileName, issues, onCopy }: YamlPreviewPanelProps) {
  const [copied, setCopied] = useState(false);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const lines = yaml.replace(/\n$/, '').split('\n');
  const safeName = sanitizeFileName(fileName);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yaml);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = yaml;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onCopy?.();
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Validation summary */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-900 min-w-0">
            {errorCount > 0 ? (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            ) : warningCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span className="truncate">
              {errorCount > 0
                ? `${errorCount} error${errorCount === 1 ? '' : 's'} to fix`
                : warningCount > 0
                  ? `Valid YAML · ${warningCount} suggestion${warningCount === 1 ? '' : 's'}`
                  : 'Valid workflow ready to use'}
            </span>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
            {lines.length} lines
          </span>
        </div>

        {issues.length > 0 && (
          <ul className="mt-3 pt-3 border-t border-slate-100 space-y-2">
            {issues.map((issue) => (
              <li
                key={issue.id}
                className={`text-xs flex items-start gap-2 ${
                  issue.severity === 'error' ? 'text-red-700' : 'text-amber-800'
                }`}
              >
                <span className="font-medium shrink-0">{issue.location}:</span>
                <span className="text-slate-700">{issue.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Dark YAML Code Card */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-slate-300 truncate">
            .github/workflows/{safeName}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={() => downloadYamlFile(yaml, safeName)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              .yml
            </button>
          </div>
        </div>

        <div className="overflow-x-auto p-4 font-mono text-[12.5px] leading-6 select-text">
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx}>
                  <td className="pr-4 text-right text-slate-600 select-none align-top w-8 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre align-top text-slate-100">
                    {renderHighlightedLine(line) || ' '}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
