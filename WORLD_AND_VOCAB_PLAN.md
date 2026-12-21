# World, Characters & Vocabulary Master Plan (PhD Visual Novel)

> **Статус:** черновик архитектуры мира и тематического плана словаря (на основе существующих файлов в `/Users/murellos/Areas/English/`). Существующие JSON (`locations.json`, `characters.json`, `sources.json`) не изменялись.

## 0. Концепция и ключевые правила
- **Город:** вымышленный университетский город **Kestrel Bay** (американский английский, **вайбы Новой Зеландии**: с одной стороны заснеженные пики в 30–40 минутах езды, с другой — пляжи, бухта, сосны, ветреная погода и расслабленная уличная культура).
- **Область PhD:** прикладная математика и программирование (численные методы, оптимизация, стохастические процессы, машинное обучение, HPC-кластеры, научный код).
- **Свобода выбора (Multiple Scene Goals):** в каждой ключевой сцене у игрока есть **2–3 альтернативные цели** (например: *поддержать*, *поспорить/защитить свою позицию*, *перевести в шутку или флирт*, *сделать свой интент*). Целевые слова подстраиваются под **тему и регистр**, а не заставляют игрока выражать чужое мнение.
- **Объём и ритм:** **20 новых единиц/день** (~600/мес) + **FSRS-повторения**:
  - **16 (80%) — разговорный блок (вечер, быт, друзья, город, отдых):** частотные слова + фразовые глаголы + идиомы.
  - **4 (20%) — академический блок (утро–день, лаба, семинары, библиотека):** слова C1–C2 / IELTS / академические связки.

---

## 1. Инвентаризация твоих источников в `/Users/murellos/Areas/English/`

| Источник | Состояние | Объём |
|---|---|---|
| `American_Oxford_3000.pdf` | В `data/sources.json` | **3 003** слова (A1–B2) |
| `American_Oxford_5000.pdf` | В `data/sources.json` | **2 000** слов (B2–C1; всего **1 386** слов уровня C1 в `sources.json`) |
| `Oxford Phrase List.pdf` | В `data/sources.json` | **1 005** фраз |
| `English_Idioms_in_Use_Intermediate_2017.pdf` | В `data/sources.json` (`units`) | **62 юнита, 1 176 идиом** |
| `Cambridge_English_Phrasal_Verbs_in_Use_Advanced...pdf` | Есть текстовый слой (не в `sources.json`) | **60 юнитов, ~1 000** фразовых глаголов |
| `English_Phrasal_Verbs_in_Use_Intermediate_2019.pdf` | **Скан (нет текстового слоя, 202 стр.)** | Нужен OCR (например, `tesseract`) перед парсингом |

---

## 2. Локации города Kestrel Bay (32 готовые + 8 новых = 40)

### Зона A — Общежитие и жилой квартал (Вечер, `Casual / Idiomatic`) — 9 локаций
*(из `locations.json`)*
1. `dorm_player_room` — Твоя комната (вид на горы или бухту)
2. `dorm_girl_room` — Комната соседки
3. `dorm_hallway` — Коридор общежития
4. `dorm_kitchen` — Общая кухня (вечерние посиделки, споры про готовку)
5. `dorm_lounge` — Комната отдыха / кинозал
6. `dorm_laundry` — Прачечная в подвале
7. `dorm_rooftop` — Крыша (ночной разговор, звёзды, силуэты гор)
8. `dorm_balcony` — Общий балкон этажа
9. `dorm_entrance` — Вход и ресепшен общаги

### Зона B — Кампус и лаба прикладной математики / CS (Утро–День, `Academic C1–C2 / Formal`) — 13 локаций
*(из `locations.json`, адаптированы под Applied Math & CS)*
10. `campus_walkway` — Главная аллея кампуса (утром видно заснеженный хребет)
11. `campus_quad` — Центральная лужайка кампуса
12. `lab_main` — Лаборатория вычислительной математики и моделирования (маркерные доски, два монитора)
13. `lab_breakroom` — Кофе-поинт при лаборатории
14. `supervisor_office` — Кабинет научного руководителя (стеллажи книг, формулы)
15. `server_room` — Серверная / HPC-кластер (GPU-стойки, охлаждение)
16. `campus_library` — Университетская библиотека (тихая зона)
17. `library_study_pod` — Переговорка в библиотеке (групповые разборы, парное программирование)
18. `lecture_hall` — Большая лекционная аудитория
19. `conference_hall` — Конференц-зал / постерная сессия
20. `campus_cafe` — Кафетерий на кампусе
21. `admin_office` — Деканат и отдел грантов
22. `campus_gym` — Спортзал, бассейн и скалодром универа

### Зона C — Город, быт и темы IELTS (День–Вечер, `Neutral / Casual`) — 10 локаций
*(7 из `locations.json` + 3 новых)*
23. `bus_stop` — Автобусная остановка у кампуса
24. `downtown_cafe` — Уютная кофейня в центре
25. `city_bookstore` — Независимый книжный
26. `supermarket` — Круглосуточный супермаркет
27. `city_park` — Городской парк у пруда
28. `botanical_garden` — Ботаническая оранжерея
29. `cozy_pub` — Студенческий паб (квизы, живая музыка)
30. **`city_clinic`** *(новая)* — Кампусная клиника и аптека (тема *Health & symptoms*)
31. **`city_bank_rental`** *(новая)* — Банк и офис аренды жилья (тема *Money, rules, contracts*)
32. **`train_station_airport`** *(новая)* — Вокзал / региональный терминал (тема *Transport, travel, luggage*)

### Зона D — Новая Зеландия: горы и океан (Выходные, отдых, свидания, `Casual / Descriptive`) — 8 локаций
*(3 из `locations.json` + 5 новых)*
33. `beach_boardwalk` — Набережная у пляжа (ветреная, чайки, кофе на вынос)
34. `sandy_beach` — Песчаный пляж и скалы
35. `hotel_lobby` — Отель конференции (выездной воркшоп)
36. **`mountain_trailhead`** *(новая)* — Начало горной тропы (хайкинг в соснах, туман)
37. **`ski_lodge`** *(новая)* — Горнолыжный лодж у заснеженных пиков (камин, глинтвейн, прокат лыж)
38. **`scenic_lookout`** *(новая)* — Смотровая площадка, где видны **и горы, и океан** (ключевая точка для романтических и глубоких сцен)
39. **`surf_shack`** *(новая)* — Сёрф-школа и прокат на берегу (доски, погода, прогнозы волн)
40. **`farmers_market`** *(новая)* — Субботний фермерский рынок у набережной (уличная еда, local crafts, small talk)

---

## 3. Персонажи (38 готовых + 6 новых = 44 персонажа)

Чтобы LLM не терял память при 44 персонажах, используем **3 уровня (Tier)**:
- **Tier 1 — Ядро (10 чел.):** глубокая память (отношения `Trust / Chemistry / Tension` + факты-якоря + личные арки).
- **Tier 2 — Постоянные (16 чел.):** средние карточки отношений + контекст последних 3 встреч.
- **Tier 3 — Локальные NPC (18 чел.):** короткие факты-теги и роль в городе/кампусе.

### Существующие 38 (из `characters.json`, адаптация под Applied Math / CS)
- **Романтические интересы (12, `romanceable: true`):** `Chloe Miller`, `Hana Sato` *(численные методы)*, `Sofia Garcia`, `Emma Lindqvist`, `Maya Patel` *(ML/статистика)*, `Zoe Chen` *(CS/геймерша)*, `Claire Dubois`, `Nina Kowalski`, `Aria Kim` *(RA)*, `Elena Rossi` *(приглашённый оптимизатор)*, `Rachel Bennett`, `Tessa Morgan` *(бариста)*.
- **Академические (13):** `Prof. Arthur Pendleton` *(твой PI, прикладная математика)*, `Dr. Evelyn Shaw`, `Marcus Chen` *(конкурент в публикации)*, `Dr. Samir Nair` *(неформальный ментор по стохастике/коду)*, `Prof. Linda Cho`, `Oliver Wright` *(HPC-кластер и Linux)*, `Beatrice Cole` *(библиотекарь)*, `Derek Vance` *(гранты)*, `Kevin Park` *(магистрант)*, `Dr. Helena Keller` *(keynote)*, `Prof. Robert Hayes` *(academic writing)*, `Amara Okafor`, `Julian Vance`.
- **Кампус / город (7):** `Liam Foster`, `Ben Kowalski` *(вахтёр общаги)*, `Leo Martinez` *(бармен)*, `Mia Turner` *(кафетерий)*, `Arthur Blackwood` *(книжный)*, `Sam Brooks` *(пляж)*, `Rosa Delgado` *(супермаркет)*.
- **Студенты (6):** `Ethan Brooks`, `Lucas Meyer`, `Olivia Grant`, `Noah Reed`, `Priya Sharma`, `Daniel Ortiz`.

### 6 новых персонажей (до 44, закрывают горы, пляж, медицину, деньги и код)
39. **`Caleb Mercer`** — Инструктор по сноуборду и хайкингу в `ski_lodge` / `mountain_trailhead` (дружеская ветка, природа, погода, риски).
40. **`Maren Solberg`** — Сёрферша и океанограф на `surf_shack` / `scenic_lookout` (опц. романтика/дружба, NZ-вайб, море и данные о волнах).
41. **`Dr. Hannah O'Neil`** — Врач кампусной клиники `city_clinic` (здоровье, симптомы, рецепты, спокойный профессиональный английский).
42. **`Victor Alvarez`** — Агент по аренде и банковский консультант в `city_bank_rental` (деньги, договоры, коммуналка, вежливые споры).
43. **`Freya Lind`** — Инженер по машинному обучению на удалёнке, завсегдатай `downtown_cafe` и `farmers_market` (разговорный тех-английский, карьера, жизнь в городе).
44. **`Tomás Silva`** — Весёлый повар-энтузиаст на `farmers_market` и в `dorm_kitchen` (еда, рецепты, идиомы, лёгкий тон).

---

## 4. Тематическое разбиение словаря (10 макро-тем)

Связка **твоих PDF / `sources.json` ↔ локаций игры ↔ IELTS / реальной жизни**:

| # | Макро-тема | Локации | `Idioms in Use` (юниты) | `Phrasal Verbs Advanced` (юниты) | `Oxford 3000/5000` + `Phrase List` |
|---|---|---|---|---|---|
| **1** | **Работа, лаба и код** | `lab_main`, `server_room`, `lab_breakroom` | U18 Effort, U25 Work, U45 Science/Tech | U19 Making progress, U31 Work, U54 Technology | tech, data, algorithm, model, bug, C1: *optimize, robust, iterative* |
| **2** | **Наука, лекции и аргументация (Academic C1–C2)** | `supervisor_office`, `lecture_hall`, `conference_hall`, `campus_library` | U5 Knowing, U11 Arguments, U27–28 Communication | U22 Supporting/opposing, U23 Agreeing, U24 Understanding, U32 Study, U33 Lectures, U34 Writing essays | C1–C2: *substantiate, caveat, mitigate, coherent, hypothesis, ambiguous* |
| **3** | **Эмоции и отношения (дружба / романтика)** | `dorm_rooftop`, `scenic_lookout`, `downtown_cafe`, `city_park` | U3 Happiness/sadness, U4 Anger, U13 Praise/criticism, U22 Relationships, U54 Heart | U39 Relationships, U40 Character, U41 Feelings, U45 How people speak | feel, trust, bond, vibe, awkward, genuine, supportive |
| **4** | **Общага, быт и одежда** | `dorm_kitchen`, `dorm_hallway`, `dorm_laundry`, `dorm_lounge` | U35 Clothes, U42 Houses & household | U37 At home, U38 Clothing & appearance | chore, bill, rent, laundry, cozy, messy, fix, roommate |
| **5** | **Еда, кафе и пабы** | `downtown_cafe`, `campus_cafe`, `cozy_pub`, `farmers_market` | U40 Food | U55 Food and drink, U42 Social life | order, tip, receipt, spice, hangout, grab a bite, tab |
| **6** | **Деньги, правила и бюрократия** | `admin_office`, `city_bank_rental`, `supermarket` | U10 Power/authority, U21 Social status, U24 Money | U35 Business, U36 Money, U53 Rules and laws | budget, deposit, lease, refund, deadline, policy, fee |
| **7** | **Природа, горы, пляж и погода (NZ-вайб)** | `mountain_trailhead`, `ski_lodge`, `sandy_beach`, `beach_boardwalk`, `surf_shack` | U33 The elements, U43 Nature, U44 Boats & sailing | U47 Nature, U48 Weather, U49 Places, U46 How people move | hike, tide, slope, forecast, trail, chilly, breeze, cliff |
| **8** | **Транспорт и путешествия** | `bus_stop`, `train_station_airport`, `hotel_lobby` | U41 Roads, U26 Speed & distance | U50 Transport | commute, delay, detour, route, transfer, luggage, pack |
| **9** | **Здоровье, спорт и отдых** | `campus_gym`, `city_clinic` | U36 Games & sport, U47–56 Body keywords | U43 Health & symptoms, U44 The body | symptom, prescription, fatigue, workout, recover, stretch |
| **10** | **Проблемы, решения, время и удача** | Любые сцены (связующий клей сюжета) | U7 Success/failure, U8–9 Problems, U17 Danger, U20 Luck, U30 Memory, U31–32 Time | U16 Time, U17 Cause/effect, U18 Memory, U27 Success/failure, U28 Problems, U29 Deciding, U52 Secrets | consequence, gamble, deadline, priority, compromise, postpone |

> **Подсказка по `Key verbs` и `Key particles` из Cambridge Advanced (U9–U15: *around, down, in, off, on, out, up*; U56–U60: *come, get, go, keep, take*):** их лучше **подмешивать по 1–2 глагола в день** к любой макро-теме, а не учить пачкой за один день (так они не путаются между собой — меньше интерференции в памяти!).

---

## 5. План «20 новых слов/день + умное повторение (FSRS)»

### Ежедневная корзина (20 новых единиц)
- **Утро–день (лаба, библиотека, кампус) — 4 академических единицы (20%):**
  - 3 слова/связки C1–C2 из `Oxford 5000` (секция `C1`) + `Oxford Phrase List`
  - 1 академический фразовый глагол (U22–24, U32–34) или идиома для аргументации (U11, U27–28)
- **Вечер (общага, кафе, город, горы, пляж, романтика) — 16 разговорных единиц (80%):**
  - **9** частотных слов/коллокаций (`Oxford 3000/5000` + `Phrase List`)
  - **4** фразовых глагола (по текущей теме сцены)
  - **3** идиомы (из `Idioms in Use` по текущей теме)

### Умное повторение (FSRS + анти-интерференция)
1. **Единый пул в `ts-fsrs`:** у каждого слова есть `WrittenStability` и `SpokenStability`.
2. **Встраивание в сюжет:** каждое утро AI Director берёт **до 8–12 «горящих» слов** из очереди FSRS и **распределяет их по 2–3 штуки в сцены дня** (подходящие по теме и регистру!).
3. **Защита от лавины:** если просроченных повторений > 35, дневная норма новых слов временно снижается (`20 → 10`), пока очередь не расчистится.
4. **Не смешивать похожие слова в один день:** не выдавать одновременно два фразовых глагола с одним корнем (например, *turn up* и *turn down*) в один и тот же день.

---

## 6. Следующие технические шаги
1. Вытащить **фразовые глаголы из `Cambridge_English_Phrasal_Verbs_in_Use_Advanced...pdf`** (есть текст!) и обогатить `data/sources.json` (или создать отдельный `data/phrasal_verbs.json`).
2. Для **`English_Phrasal_Verbs_in_Use_Intermediate_2019.pdf`** (скан): при желании прогнать OCR через `tesseract`, либо использовать только текстовые списки.
3. Обновить `phd_novel/data/locations.json` (32 → 40 локаций) и `characters.json` (38 → 44 персонажа) под сеттинг Kestrel Bay + Applied Math/CS.
4. Спроектировать схему веб-приложения (React/Vite + `ts-fsrs` + 2 ИИ: `Judge` и `Actor+Director` + `Text-only` / `Voice` режимы).
