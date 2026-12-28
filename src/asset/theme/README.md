# 네온 배경 자산 관리 기록

게임 화면에는 이미지 출처를 표시하지 않는다. 아래는 개발용 자산 관리 기록이다.

- 모바일(화면 너비 720px 이하)에서 `neon-space-mobile.webp`를 사용한다.
- PC(720px 초과)에서는 `neon-space-desktop.webp`를 사용한다.
- 선택: 사용자 승인 후보 2번
- 원본 제목: Stars at night time / Tal vez Orión
- 사진가: José Ignacio Pompé
- 자산 페이지: https://unsplash.com/photos/stars-at-night-time-UPf1YwskFOs
- 원본 이미지: https://images.unsplash.com/photo-1545164027-0d5617cef5fc
- 라이선스: Unsplash License
- 조건: 게임 내 사용과 배포가 가능하며 크레딧은 필수가 아니다. 원본 사진 자체의 무변형 판매·경쟁 사진 서비스 구축은 허용되지 않는다.
- 라이선스: https://unsplash.com/license
- 원본 사진: 5730 × 3910, 3612660 bytes
- 원본 SHA-256: `5e1386b499efdb4438459cf645820bdc3e4cdeca921888179c8a7c3a312b2e88`
- 확인일: 2026-10-28

## 배포 이미지

기존 JPEG(2560 × 1747, 336983 bytes)에서 보드에 보이는 영역과 가장자리 여백을
남겼다. 왼쪽 1231px, 위쪽 229px에서 시작하는 1152 × 1152 영역을 사용한다.
PC용은 이 크기를 유지하고 모바일용은 896 × 896으로 축소했다. 두 파일 모두
이전 WebP를 다시 압축하지 않고 JPEG에서 직접 WebP 품질 90으로 인코딩했다.

- 변환 전 JPEG SHA-256: `f56d063669ad3c76dffbdcba8165110260c8aecc26fcd9177d33d516717b1669`
- 모바일 30300 bytes, SHA-256 `491ad7d40b591e97227cbfeb765fd7848fca277c8afd68a3efc5a0e9ac432a9e`
- PC 49472 bytes, SHA-256 `d38cc1e74bab0867210184859536c2ef5c6e40f4ae40fdfea07df81e178e5827`

게임과 상점 미리보기에서 같은 `ThemeFieldBackground`의 `<picture>`를 사용한다.
기존 사진의 (67%, 39.5%)에 있던 보랏빛 주 피사체는 잘라낸 이미지에서
약 (42.031%, 40.023%)에 있다. 이 지점을 필드의 (42%, 40%)에 고정한다.
기존 구도를 유지하도록 필드 대비 이미지 높이 160%에 1152/1747을 곱했다.
게임 중 배치한 블록은 다른 배경과 마찬가지로 사진을 가릴 수 있다.

CSS로 별이나 성운을 생성하지 않는다. 원본에 이미 들어 있는 빛 번짐·촬영 궤적은
추가 효과나 해상도 확대로 만든 것이 아니다.
