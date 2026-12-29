# lemon-todo-card

할 일 목록과 캘린더를 보고 고치는 Home Assistant 커스텀 카드입니다.

![할 일 카드](preview.webp)

- 엔티티 하나에 카드 하나를 씁니다. `todo.*` 는 목록으로, `calendar.*` 는 다가오는 일정으로
  보여 줍니다.
- 음성 비서처럼 HA 안에서 바꾼 내용은 새로고침 없이 바로 나타납니다. 구글 캘린더 앱에서 바꾼 일정은
  HA 가 15분마다 가져오며, 카드를 열거나 앱으로 돌아올 때는 바로 가져옵니다.
- 할 일은 추가, 완료, 수정, 삭제, 순서 이동을 할 수 있습니다. 날짜가 있는 일은 캘린더에 적습니다.
- 일정은 추가와 삭제만 할 수 있습니다. HA 의 구글 캘린더 연동이 수정을 지원하지 않아, 수정은
  상세 창의 **구글 캘린더 열기** 로 합니다.
  ([Google Calendar 연동 문서](https://www.home-assistant.io/integrations/google/))

## 설치

HACS 우상단 메뉴에서 **Custom repositories** 를 열고 `LemonDouble/lemon-todo-card` 를 Type
**Dashboard** 로 추가한 뒤, 목록에서 받습니다.
([HACS — Custom repositories](https://www.hacs.xyz/docs/faq/custom_repositories/))

## 설정

| 키 | 설명 |
|---|---|
| `entity` | `todo.*` 또는 `calendar.*` 엔티티 (필수) |
| `title` | 제목. 생략하면 엔티티 이름을 씁니다 |
| `item_name` | 항목을 부르는 말. "살 것" 으로 정하면 "살 것 3개", "살 것 추가" 로 표시합니다 |
| `icon`, `color` | 아이콘과 강조색 |
| `categories` | 종류 이름 목록. 지정하면 종류별로 묶고 완료 표시 칸을 없앱니다 (`todo` 전용) |
| `days` | 며칠 뒤까지 볼지. 기본 30 (`calendar` 전용) |

```yaml
type: custom:lemon-todo-card
entity: todo.memory
item_name: 기억
categories: [물건, 습관, 취향]
```

종류는 항목의 메모(`description`)에 저장합니다. 메모가 `categories` 에 없는 항목은 "기타" 로 묶습니다.

## 개발

빌드 과정이 없으며, `dist/lemon-todo-card.js` 를 바로 고칩니다. 아래처럼 띄운 뒤 `test.html` 을 열면
HA 없이 가짜 데이터로 시험할 수 있습니다. 주소 끝에 `?dark` 를 붙이면 어두운 화면이 됩니다.

```bash
python3 -m http.server
```
