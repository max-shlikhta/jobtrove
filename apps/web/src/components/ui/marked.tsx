import { Fragment, type ReactNode } from 'react';
import { findRanges } from '@/lib/search';
import type { MarkedProps } from './ui.types';

// A text with the query's words marked, as a list of search results shows them.
export const Marked = ({ text, terms }: MarkedProps) => {
  const ranges = findRanges(text, terms);

  if (ranges.length === 0) {
    return text;
  }

  const parts: ReactNode[] = [];
  let at = 0;

  for (const [start, end] of ranges) {
    parts.push(<Fragment key={`t${String(start)}`}>{text.slice(at, start)}</Fragment>);
    parts.push(
      <mark key={`m${String(start)}`} className="found">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }

  parts.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return parts;
};
