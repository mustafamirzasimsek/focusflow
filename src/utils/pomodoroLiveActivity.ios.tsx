import { Text, VStack, HStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, padding } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';
import { AppState } from 'react-native';

type TimerProps = { deadline: number; label: string };

const pomodoro = createLiveActivity('ButinoPomodoro', (props: TimerProps, environment: LiveActivityEnvironment) => {
  'widget';
  const deadline = new Date(props.deadline);
  const interval = { lower: new Date(Math.min(Date.now(), props.deadline)), upper: deadline };
  const ink = environment.colorScheme === 'dark' ? '#F2F5FF' : '#182947';
  const hasEnded = environment.isStale || Date.now() >= props.deadline;
  const timer = hasEnded ? <Text modifiers={[font({ design: 'monospaced', weight: 'semibold' })]}>00:00</Text>
    : <Text timerInterval={interval} countsDown
        modifiers={[font({ design: 'monospaced', weight: 'semibold' })]} />;
  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 14 }), foregroundStyle(ink)]}>
        <VStack alignment="leading" spacing={3}>
          <Text modifiers={[font({ weight: 'semibold' })]}>Butino</Text>
          <Text>{props.label}</Text>
        </VStack>
        {timer}
      </HStack>
    ),
    compactLeading: <Text modifiers={[font({ weight: 'semibold' })]}>B</Text>,
    compactTrailing: timer,
    minimal: <Text modifiers={[font({ weight: 'semibold' })]}>B</Text>,
    expandedLeading: <Text modifiers={[font({ weight: 'semibold' })]}>Butino</Text>,
    expandedTrailing: timer,
    expandedBottom: <Text>{props.label}</Text>,
  };
});

let last = '';
export async function syncPomodoroLiveActivity(plan: TimerProps | null): Promise<void> {
  const instances = pomodoro.getInstances();
  if (!plan || plan.deadline <= Date.now()) {
    last = '';
    await Promise.allSettled(instances.map((activity) => activity.end('immediate')));
    return;
  }
  const staleAt = new Date(plan.deadline);
  const key = JSON.stringify(plan);
  const [primary, ...extras] = instances;
  if (primary) {
    if (last !== key) await primary.update(plan, staleAt);
    await Promise.allSettled(extras.map((activity) => activity.end('immediate')));
    last = key;
  } else if (AppState.currentState === 'active') {
    pomodoro.start(plan, 'butino://', staleAt);
    last = key;
  }
}
