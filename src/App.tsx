import { Layout } from './components/Layout';
import { EmptyState } from './components/Status';
import { useRoute } from './lib/router';
import { ComingSoon } from './pages/ComingSoon';
import { ExplorePage } from './pages/ExplorePage';
import { PathPage, PathsPage } from './pages/PathsPage';
import { StoryPage } from './pages/StoryPage';
import { TodayPage } from './pages/TodayPage';

export function App() {
  const route = useRoute();
  return (
    <Layout route={route}>
      {(() => {
        switch (route.name) {
          case 'today':
            return <TodayPage />;
          case 'explore':
            return <ExplorePage />;
          case 'paths':
            return <PathsPage />;
          case 'path':
            return <PathPage id={route.id} />;
          case 'story':
            return <StoryPage key={route.id} id={route.id} />;
          case 'vocabulary':
            return <ComingSoon title="Vocabulary" description="Saved words will be listed here." />;
          case 'review':
            return <ComingSoon title="Review" description="Spaced-repetition review of your saved words will appear here." />;
          case 'progress':
            return <ComingSoon title="Progress" description="Stories completed, quiz results and review activity will appear here." />;
          case 'settings':
            return <ComingSoon title="Settings" description="Level, display, backup and data settings will appear here." />;
          case 'not-found':
            return <EmptyState title="Page not found" />;
        }
      })()}
    </Layout>
  );
}
