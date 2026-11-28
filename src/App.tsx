import { Layout } from './components/Layout';
import { LearningDataProvider } from './data/LearningDataContext';
import { EmptyState } from './components/Status';
import { useRoute } from './lib/router';
import { ProgressPage } from './pages/ProgressPage';
import { ReviewPage } from './pages/ReviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { VocabularyPage } from './pages/VocabularyPage';
import { ExplorePage } from './pages/ExplorePage';
import { PathPage, PathsPage } from './pages/PathsPage';
import { StoryPage } from './pages/StoryPage';
import { TodayPage } from './pages/TodayPage';

export function App() {
  return (
    <LearningDataProvider>
      <Routes />
    </LearningDataProvider>
  );
}

function Routes() {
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
            return <VocabularyPage />;
          case 'review':
            return <ReviewPage />;
          case 'progress':
            return <ProgressPage />;
          case 'settings':
            return <SettingsPage />;
          case 'not-found':
            return <EmptyState title="Page not found" />;
        }
      })()}
    </Layout>
  );
}
