---
name: recheck
description: 츠기 카드 재확인 처리. 「재확인 필요 (날짜)」 이슈가 열렸거나, recheckBy가 지난 카드·죽은 관련 글 링크를 정리해 달라는 요청("재확인 처리", "재확인 이슈", "recheck")을 받았을 때 쓴다. 대상 수집부터 공식 출처 대조, checks 갱신, PR·병합까지의 순서다.
---

# 카드 재확인

매주 월요일 `recheck.yml`이 「재확인 필요 (YYYY-MM-DD)」 이슈를 연다. 이 스킬은 그 이슈를 닫을 때까지의 순서다.
판단 기준은 `CLAUDE.md`의 「Claude 카드 검토」 7항목과 관련 영상·글 기준 5항목 그대로다. 여기에 다시 적지 않으니 그쪽을 본다.

## 1. 대상 모으기

이슈 목록은 월요일 아침 기준이라 그 뒤 기한이 지난 카드가 빠져 있다. 이슈와 지금 상태를 둘 다 본다.

```bash
# 열려 있는 재확인 이슈 (recheck 라벨이 없을 수 있어 제목으로 찾는다)
gh api "repos/tsugi-app/tsugi-app.github.io/issues?state=open&per_page=100" \
  --jq '.[] | select(.pull_request == null) | select(.title | startswith("재확인 필요")) | "#\(.number) \(.title)"'

# 지금 기한이 지난 카드와 카드별 파일·소식 상태
node .claude/skills/recheck/due.mjs

# 죽은 관련 글 링크 (네트워크가 막히면 아무것도 안 나온다 — 그때는 "점검 못 함"으로 보고)
node scripts/check-media.mjs
```

`due.mjs`는 옵션 없이 돌리면 `validate.mjs`의 「재확인 필요」 경고와 같은 목록을 낸다. `--within 3`을 붙이면 3일 안에 기한이 오는 카드까지 함께 나온다. 같은 주에 PR을 한 번 더 열지 않으려면 같이 처리한다. 카드 하나만 볼 때는 `due.mjs <placeId>`.

## 2. 카드마다 대조

카드 하나는 파일 넷이다: `content/places/<id>.json`, `takes/<id>.json`, `checks/<id>.json`, 그리고 `updates/`에서 `placeId`가 같은 파일들.

1. check의 `sources`와 place의 `official`을 직접 연다. 지난번 `uncertain`에 "직접 열어 볼 곳"이라고 적힌 주소부터 본다.
2. update의 `start`·`end`·`note`, take, place의 주소·영업 정보가 출처와 지금도 같은지 본다.
3. 그 장소의 다음 소식(다음 전시·팝업·계절 메뉴, 연말연시 같은 휴업 공지)이 공식 페이지에 올라왔는지 본다.

열리지 않는 사이트는 사유를 구분한다.
- 작업 환경 네트워크가 막은 경우(프록시 거절): 막힌 호스트를 모아 환경 허용 목록 추가를 한 번 제안한다. 승인되지 않으면 아래처럼 `uncertain`에 적고 넘어간다.
- 사이트가 막은 경우(403·봇 확인·점검 화면)나 게시가 없는 경우: 우회하지 않는다. 보도자료와 지난 확인값을 기준으로 두고 사유를 `uncertain`에 구체적으로 적는다(검토 7번).

## 3. 결과별 처리

| 확인 결과 | 할 일 |
|---|---|
| 바뀐 것 없음 | check만 갱신 |
| 값이 출처와 다름 | update `note`·take·place를 출처 값으로 고친다. 출처에 없는 값은 지우고 `uncertain`에 적는다 |
| 소식이 끝났고 다음 소식이 없음 | update 파일은 지우지 않는다(끝난 소식은 화면에서 저절로 빠진다). `uncertain`에 "○○(기간) 종료로 소식 없음 — 화면에서 빠짐"과 다음 소식을 어디까지 찾아봤는지 적는다 |
| 다음 소식이 올라옴 | `content/updates/<placeId>-<내용>-<연도>.json`을 새로 쓴다. `limited`면 `end` 필수, `source`는 그 소식이 실린 주소 |
| 계속 영업하는 가게의 개점 소식이 60일을 넘김 | take에 `evergreen: true`가 있는지 본다. 있으면 take에 날짜·회기·이번 행사 내용이 남아 있지 않은지 본다(검토 6번) |
| 관련 글 링크가 죽음 | `place.media`에서 빼거나 기준 5항목에 맞는 다른 글로 바꾼다 |
| 같은 건물의 다른 공간 소식 | 이 카드에 넣지 않는다. 넣지 않은 이유를 `uncertain`에 적는다 |

레이더 이슈에 있는 같은 장소 후보는 참고만 한다. 카드로 옮길 때는 공식 출처를 다시 확인한다.

## 4. check 갱신

- `checkedAt`: 확인을 마친 날(도쿄 날짜). `checkedBy`: `claude`.
- `recheckBy`: 진행 중이거나 예정된 소식이 있으면 끝나기 전, 기간이 길면 중간. 소식이 없는 상시 카드는 4주 뒤. 공식 페이지를 못 열어 보도자료만으로 둔 카드는 2주 안으로 당긴다.
- `uncertain`: 이번에 풀린 항목은 지우고, 못 푼 항목은 날짜와 사유를 붙여 남긴다. 좌표 기준처럼 계속 유효한 메모는 그대로 둔다.
- `sources`: 이번에 새로 대조한 주소를 더한다.

`checks/`는 내부 기록이라 화면에 나오지 않는다. 사용자에게 보일 내용은 update `note`와 take에 쓴다.

## 5. 검사·PR·병합

```bash
cd app && npm run validate && npm test && npm run build && cd .. && node --test scripts/*.test.mjs
```

`validate`에 「재확인 필요」 경고가 남아 있으면 빠뜨린 카드가 있는 것이다.

커밋 전에 `git config user.email`이 `CLAUDE.md`에 적힌 사용자 계정인지 확인한다. PR 본문은 이 꼴로 쓴다.

```markdown
재확인 이슈 #NN의 N곳을 확인했어요.

## 바뀐 것
- **장소 이름**: 무엇을 어떤 출처로 고쳤는지 (소식 추가·종료·값 수정)
- 나머지 N곳: 출처 변경 없음, 확인일·recheckBy만 갱신

## 확인 못 한 곳 (uncertain에 적음)
못 연 사이트와 사유. 편집자가 직접 열어 볼 곳

## 검사
- [x] `npm run validate` (오류 0, 경고 0)
- [x] `npm test`
- [x] `npm run build`
- [x] `node --test scripts/*.test.mjs`

Closes #NN
```

「Claude 카드 검토」를 마친 카드는 CI 통과 뒤 바로 병합한다. 검토를 못 마친 카드가 섞여 있으면 그 카드는 `claude-draft`로 두고 병합하지 않는다.
병합 뒤 `next` 라벨 이슈의 재확인 항목에 처리한 이슈·PR 번호를 적는다.
