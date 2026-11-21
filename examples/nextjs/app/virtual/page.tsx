import VirtualFootball from '@/components/VirtualFootball';

export const metadata = { title: 'Virtual football' };

export default function VirtualPage() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        background: '#080b10',
      }}
    >
      <VirtualFootball game="vfootball" />
    </main>
  );
}
