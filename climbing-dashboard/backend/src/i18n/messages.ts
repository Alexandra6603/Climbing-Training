import type { Language } from './language.js';

/**
 * Английские версии сообщений API. Код бросает ошибки по-русски, а localizeResponses
 * переводит поле message, если клиент попросил английский. Сообщения с подстановками
 * описаны шаблонами. Новое сообщение без перевода уйдёт по-русски — тест в messages.test.ts
 * следит, чтобы у каждого русского сообщения в коде был перевод.
 */
const exact: Record<string, string> = {
  // Общие
  'Не найдено.': 'Not found.',
  'Недостаточно прав.': 'Not enough permissions.',
  'Некорректный JSON.': 'Invalid JSON.',
  'Внутренняя ошибка сервера.': 'Internal server error.',
  'Нужно войти в аккаунт.': 'Please sign in.',
  'Сессия истекла. Войди заново.': 'Your session has expired. Please sign in again.',
  'Это действие недоступно для вашей роли.': 'This action is not available for your role.',

  // Вход и аккаунт
  'Не переданы данные авторизации Telegram.': 'Telegram authorization data is missing.',
  'Вход через Telegram не настроен на сервере.': 'Telegram sign-in is not configured on the server.',
  'Не удалось проверить авторизацию Telegram.': 'Could not verify Telegram authorization.',
  'Ссылка недействительна или устарела. Запроси новую.': 'This link is invalid or has expired. Request a new one.',
  'Ссылка для подключения устарела. Создай новую в профиле.': 'This connection link has expired. Create a new one in your profile.',
  'Этот Telegram уже привязан к другому аккаунту Crux.': 'This Telegram account is already linked to another Crux account.',
  'Telegram уже подключён к аккаунту.': 'Telegram is already connected to your account.',
  'К аккаунту уже подключён другой Telegram.': 'Another Telegram account is already connected.',
  'Укажи корректную почту.': 'Enter a valid email.',
  'Укажи имя (до 64 символов).': 'Enter your name (up to 64 characters).',
  'Эта почта уже зарегистрирована. Попробуй войти.': 'This email is already registered. Try signing in.',
  'Слишком много попыток входа. Попробуй через 15 минут.': 'Too many sign-in attempts. Try again in 15 minutes.',
  'Неверная почта или пароль.': 'Incorrect email or password.',
  'Почта уже добавлена к аккаунту.': 'An email is already added to your account.',
  'Эта почта уже используется другим аккаунтом.': 'This email is already used by another account.',
  'У аккаунта нет входа по почте.': 'This account has no email sign-in.',
  'Текущий пароль неверный.': 'Current password is incorrect.',
  'Письмо уже отправлено. Повторить можно через минуту.': 'Email already sent. You can try again in a minute.',
  'Почта уже подтверждена.': 'Email is already verified.',
  'К аккаунту не привязана почта.': 'No email is linked to this account.',
  'Неизвестный язык.': 'Unknown language.',
  'Роль должна быть CLIMBER или TRAINER.': 'Role must be CLIMBER or TRAINER.',
  'Пользователь не найден.': 'User not found.',
  'Роль уже выбрана.': 'Role has already been selected.',

  // Группы
  'Название группы — от 1 до 80 символов.': 'Group name must be 1 to 80 characters.',
  'Группа не найдена.': 'Group not found.',
  'Управлять группой может только её тренер.': 'Only the group coach can manage it.',
  'Участник не найден.': 'Member not found.',
  'Приглашение недействительно. Попросите у тренера новую ссылку.': 'This invite is invalid. Ask your coach for a new link.',
  'Это ваша группа — вы в ней тренер.': 'This is your own group — you coach it.',

  // Нормативы
  'Укажите норматив и корректное числовое значение.': 'Choose a standard and enter a valid number.',
  'Некорректное значение норматива.': 'Invalid standard value.',
  'Норматив не найден.': 'Standard not found.',
  'Укажите название норматива.': 'Enter the standard name.',
  'Выберите единицу: кг, см, секунды или повторения.': 'Choose a unit: kg, cm, seconds or reps.',
  'Норматив с таким названием уже есть.': 'A standard with this name already exists.',
  'Единицу нельзя поменять: по нормативу уже есть результаты.': 'The unit can’t be changed: this standard already has results.',
  'Добавьте хотя бы одну сдачу.': 'Add at least one test.',
  'Сдача не найдена.': 'Test not found.',
  'Некорректная сдача.': 'Invalid test entry.',
  'Укажите дату сдачи.': 'Enter the test date.',
  'Некорректная дата сдачи.': 'Invalid test date.',
  'Дата сдачи не может быть в будущем.': 'The test date can’t be in the future.',
  'Укажите значения нормативов.': 'Enter the standard values.',
  'Укажите хотя бы одно значение норматива.': 'Enter at least one standard value.',
  'Новую попытку можно добавить не чаще одного раза в три месяца.': 'You can add a new attempt at most once every three months.',
  'Укажите попытку, норматив и корректное числовое значение.': 'Choose an attempt and a standard, and enter a valid number.',
  'Попытка не найдена.': 'Attempt not found.',
  'Завершённую попытку нельзя изменить.': 'A completed attempt cannot be changed.',
  'Не удалось определить попытку.': 'Could not determine the attempt.',
  'Эта попытка уже завершена.': 'This attempt is already completed.',
  'Попыток не найдено.': 'No attempts found.',
  'Последнюю попытку нельзя удалить, потому что она уже завершена.': 'The latest attempt cannot be deleted because it is already completed.',
  'Нормативы можно смотреть только у учеников своих групп.': 'You can only view standards of students in your groups.',
  'Введите корректное числовое значение.': 'Enter a valid number.',
  'Слишком много знаков после запятой для этого норматива.': 'Too many decimal places for this standard.',
  'Для секунд и повторений укажите целое число.': 'Use a whole number for seconds and reps.',

  // Упражнения
  'Упражнение не найдено или его нельзя изменить.': 'Exercise not found or cannot be changed.',
  'Укажите название, группу и формат; числовые параметры должны быть целыми неотрицательными числами.': 'Enter a name, group and format; numeric fields must be whole non-negative numbers.',
  'Неизвестный блок упражнений.': 'Unknown exercise group.',
  'Упражнение используется в тренировках. Сначала уберите его оттуда.': 'This exercise is used in workouts. Remove it from them first.',

  // Тренировки
  'Дата в формате ГГГГ-ММ-ДД.': 'Date must be in YYYY-MM-DD format.',
  'Некорректная дата.': 'Invalid date.',
  'Параметры таймера: целые числа — работа от 1 сек, циклов и сетов от 1, отдых и подготовка от 0.': 'Timer settings must be whole numbers: work from 1 s, cycles and sets from 1, rest and prep from 0.',
  'Название тренировки — от 1 до 100 символов.': 'Workout name must be 1 to 100 characters.',
  'У каждого упражнения должен быть exerciseId.': 'Every exercise needs an exerciseId.',
  'Некорректный id упражнения тренировки.': 'Invalid workout exercise id.',
  'Укажите, для кого тренировка: SELF, GROUP с groupId или USER с userId.': 'Specify who the workout is for: SELF, GROUP with groupId, or USER with userId.',
  'Текст заметки — до 1000 символов.': 'Note must be up to 1000 characters.',
  'Запишите текст заметки или вес.': 'Enter a note or a weight.',
  'Вес можно записать только у упражнения с отягощением.': 'Weight can only be recorded for a weighted exercise.',
  'Тренировка не найдена.': 'Workout not found.',
  'Назначать тренировки другим может только тренер.': 'Only coaches can assign workouts to others.',
  'Это не ваша группа.': 'This is not your group.',
  'Этот скалолаз не состоит в ваших группах.': 'This climber is not in your groups.',
  'Некоторые упражнения не найдены или недоступны.': 'Some exercises were not found or are unavailable.',
  'Изменять тренировку может только её автор.': 'Only the author can edit this workout.',
  'Упражнение тренировки не найдено — обновите страницу.': 'Workout exercise not found. Refresh the page.',
  'Упражнение не найдено в тренировке.': 'Exercise not found in this workout.',
  'Заметка не найдена.': 'Note not found.',
  'Удалять можно только свои заметки.': 'You can only delete your own notes.',
  'Название тренировки — до 100 символов.': 'Workout name must be up to 100 characters.',

  // Уровни сложности
  'Уровень не найден.': 'Level not found.',
  'Уровень с таким названием уже есть.': 'A level with this name already exists.',
  'Некоторые уровни не найдены.': 'Some levels were not found.',
  'Упражнение не найдено.': 'Exercise not found.',
  'Название уровня — от 1 до 40 символов.': 'Level name must be 1 to 40 characters.',
  'levelIds — список id уровней.': 'levelIds must be a list of level ids.',
  'levelId — id уровня или null.': 'levelId must be a level id or null.',

  // Аналитика и админка
  'Неизвестный тип события.': 'Unknown event type.',
  'Нужен путь экрана.': 'Screen path is required.',
  'Неизвестный часовой пояс.': 'Unknown time zone.',
  'Укажи почту получателя.': 'Enter the recipient email.',
};

/** Названия полей, которые подставляются в сообщения о проверке тренировки. */
const fields: Record<string, string> = {
  'Подходы': 'Sets',
  'Повторения': 'Reps',
  'Вес': 'Weight',
  'Комментарий к упражнению': 'Exercise comment',
  'Заметка': 'Note',
  'Название': 'Name',
};
const field = (name: string) => fields[name] ?? name;

const patterns: [RegExp, (match: RegExpMatchArray) => string][] = [
  [/^Пароль должен быть не короче (\d+) символов\.$/, (m) => `Password must be at least ${m[1]} characters.`],
  [/^Пароль должен быть не длиннее (\d+) символов\.$/, (m) => `Password must be at most ${m[1]} characters.`],
  [/^(.+): не больше (\d+) символов\.$/, (m) => `${field(m[1])}: at most ${m[2]} characters.`],
  [/^(.+): целое число от (.+) до (.+)\.$/, (m) => `${field(m[1])}: a whole number from ${m[2]} to ${m[3]}.`],
  [/^(.+): число от (.+) до (.+)\.$/, (m) => `${field(m[1])}: a number from ${m[2]} to ${m[3]}.`],
  [/^Список упражнений обязателен, максимум (\d+)\.$/, (m) => `Exercise list is required, up to ${m[1]}.`],
  [/^Задайте все параметры таймера для «(.+)»\.$/, (m) => `Set all timer parameters for “${m[1]}”.`],
  [/^Можно завести не больше (\d+) своих нормативов\.$/, (m) => `You can create at most ${m[1]} of your own standards.`],
  [/^За раз можно внести не больше (\d+) сдач\.$/, (m) => `You can add at most ${m[1]} tests at once.`],
  [/^Укажите от 1 до (\d+) копий\.$/, (m) => `Specify 1 to ${m[1]} copies.`],
  [/^Можно завести не больше (\d+) уровней\.$/, (m) => `You can create at most ${m[1]} levels.`],
  [/^Период — одно из: (.+) дней\.$/, (m) => `Period must be one of: ${m[1]} days.`],
];

/** Сообщение на нужном языке. Неизвестное сообщение возвращается как есть. */
export function translateMessage(message: string, language: Language): string {
  if (language === 'ru') return message;
  if (exact[message]) return exact[message];
  for (const [pattern, render] of patterns) {
    const match = message.match(pattern);
    if (match) return render(match);
  }
  return message;
}
