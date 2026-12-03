import type { ReactNode } from 'react';
import { Command } from 'cmdk';
import { FileText, History, MapPin } from 'lucide-react';
import {
  HISTORY_LINKS, SEARCH_ITEM_CLASS, type SearchDoc, type SearchFilter, type SearchSelection,
} from '../searchModel';

interface Props {
  docs: SearchDoc[];
  recent: SearchSelection[];
  activeFilter: SearchFilter;
  showPages: boolean;
  showRecent: boolean;
  onSelect: (selection: SearchSelection) => void;
}

function LinkItem({ icon, label, detail, value, onSelect }: {
  icon: ReactNode;
  label: string;
  detail: string;
  value: string;
  onSelect: () => void;
}) {
  return (
    <Command.Item value={value} onSelect={onSelect} className={SEARCH_ITEM_CLASS}>
      <div className="flex items-center w-full">
        <span className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-white/5 text-muted-foreground">
          {icon}
        </span>
        <div className="flex flex-col min-w-0">
          <span className="font-semibold truncate">{label}</span>
          <span className="font-mono text-[9px] text-muted-foreground truncate">{detail}</span>
        </div>
      </div>
    </Command.Item>
  );
}

export function SearchPageGroups({ docs, recent, activeFilter, showPages, showRecent, onSelect }: Props) {
  const showLinks = activeFilter === 'pages' || (activeFilter === 'all' && showPages);

  return (
    <>
      {activeFilter === 'all' && showRecent && recent.length > 0 && (
        <Command.Group heading="Recent">
          {recent.map((item) => (
            <LinkItem
              key={item.href}
              icon={<History size={12} />}
              label={item.label}
              detail={item.detail ?? item.href}
              value={`${item.label} ${item.detail ?? ''} recent`}
              onSelect={() => onSelect(item)}
            />
          ))}
        </Command.Group>
      )}

      {showLinks && docs.length > 0 && (
        <Command.Group heading="Docs">
          {docs.map((doc) => (
            <LinkItem
              key={doc.slug}
              icon={<FileText size={12} />}
              label={doc.title}
              detail={doc.description}
              value={`${doc.title} ${doc.description} docs`}
              onSelect={() => onSelect({ href: `/docs/${doc.slug}`, label: doc.title, detail: 'Docs' })}
            />
          ))}
        </Command.Group>
      )}

      {showLinks && (
        <Command.Group heading="History">
          {HISTORY_LINKS.map((link) => (
            <LinkItem
              key={link.href}
              icon={<MapPin size={12} />}
              label={link.label}
              detail={link.detail}
              value={`${link.label} ${link.detail}`}
              onSelect={() => onSelect(link)}
            />
          ))}
        </Command.Group>
      )}
    </>
  );
}
