# VANTAGE — CONTROL THE BATTLEFIELD

Мобильный 3D FPS на Three.js + TypeScript + Vite + Capacitor. Горизонтальный экран, управление касаниями.

## Что сейчас в проекте (этап 1)

- **Враг (YELLOW)**: `public/assets/models/soldier_yellow_enemy.glb` (исходный файл `69caface-____`, жёлтая полоса).
- **Наш (WHITE)**: `public/assets/models/soldier_white_ally.glb` (исходный файл `23dc40f7-___`, белая полоса).
- **Руки игрока**: `public/assets/models/hands_player.glb` (исходный файл `7bd1edab-_______`). Рукава направлены к экрану.
- **Автомат AK**: `public/assets/models/rifle_ak.glb` (исходный файл `5856e21a-____`). Один для всех.
- Вид от первого лица: руки и автомат прикреплены к камере, есть отдача, покачивание при ходьбе и вспышка выстрела.
- Тестовый полигон с ящиками и стенами, коллизии, прыжок, присед, спринт.
- Управление: плавающий джойстик слева, обзор справа, круглые кнопки справа внизу (огонь, прыжок, присед, спринт), пауза.
- ПК для проверки: WASD, мышь, F — огонь, Space — прыжок, C — присед, Shift — спринт, Esc — пауза.

Не входит в этот этап: дроны, гранаты, снайперская винтовка, захват точек A–E, боты, полноценная карта, меню и настройки.

## Важно про модели

- В файлах моделей **нет скелета и нет анимаций** (проверено по GLB: один меш, без skin и joints).
  Анимация солдат процедурная: дыхание, покачивание шага, наклон тела. Ноги и руки отдельно не гнутся.
  Полноценная анимация потребует модели с риггингом.
- Подписи файлов в исходной передаче перепутаны: файл «руки» содержит автомат, файл «Автомат» содержит руки. В проекте файлы названы по содержимому.

## Запуск в Termux

```bash
pkg update && pkg install nodejs-lts unzip git
unzip -o VANTAGE_PROJECT.zip -d ~
cd ~/VANTAGE
npm install
npm run dev
```

Открой `http://localhost:5173` в Chrome на телефоне.

## Сборка веб-версии

```bash
npm run typecheck
npm run build
```

Результат в папке `dist/`.

## Сборка APK через GitHub Actions

Workflow `.github/workflows/build.yml` делает три вещи:
1. `web`: проверка типов, сборка, artifact `vantage-web`.
2. `apk`: создаёт Android-проект Capacitor (только если папки `android/` нет), ставит альбомную ориентацию, собирает **debug APK**, artifact `vantage-debug-apk`.

Release-APK требует keystore. Он хранится только в секретах GitHub Actions и в репозиторий не попадает.

Папка `android/` генерируется автоматически в CI, в репозиторий её коммитить не нужно.

## Настройка положения рук и автомата

Смещения в `src/game/config.ts`, блок `viewModel`:
`hands.position`, `hands.rotation`, `rifle.position`, `rifle.rotation`.

## Структура

```
src/
  main.ts              точка входа, цикл, пауза, ориентация
  game/config.ts       все настраиваемые числа
  assets/loader.ts     загрузка GLB, нормализация масштаба
  team/teams.ts        команды WHITE / YELLOW, TeamManager
  world/map.ts         тестовый полигон и коллизии
  player/controller.ts движение, гравитация, прыжок, присед, коллизии
  input/input.ts       джойстик, обзор, кнопки, клавиатура
  weapons/viewmodel.ts руки и автомат у камеры
  characters/soldier.ts солдаты в мире (процедурная анимация)
  ui/                  HUD и DOM-помощники
public/assets/models/  исходные GLB-модели
capacitor.config.json  настройки Capacitor (appId com.ivangames.vantage)
```
