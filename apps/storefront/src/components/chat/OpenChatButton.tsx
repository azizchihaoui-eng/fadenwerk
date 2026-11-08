'use client';

import { Button } from '@/components/ui/Button';
import { ChatIcon } from '@/components/ui/icons';
import { OPEN_CHAT_EVENT } from './ChatWidget';

/** A regular button anywhere on the page that opens the chat panel. */
export function OpenChatButton({ label = 'Open the live chat' }: { label?: string }) {
  return (
    <Button variant="secondary" onClick={() => window.dispatchEvent(new Event(OPEN_CHAT_EVENT))}>
      <ChatIcon size={18} /> {label}
    </Button>
  );
}
