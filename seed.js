// 첫 실행 시 예시 취미 페이지를 채워 넣어 화면이 비어 보이지 않게 한다.
import bcrypt from 'bcryptjs';
import { db } from './db.js';

export function seedIfEmpty() {
  const d = db.data;
  if (d.hobbies.length > 0) return;

  const host = {
    id: db.id(),
    username: 'galmaerer',
    nickname: '갈매쌤',
    passwordHash: bcrypt.hashSync('galmaerer', 10),
    createdAt: Date.now()
  };
  d.users.push(host);

  const samples = [
    {
      name: '운동', icon: '🏃', tags: ['줄넘기', '달리기', '건강'],
      description: '몸을 움직이는 즐거움을 찾아봐요! 작은 기록이 쌓이면 큰 자신감이 됩니다.',
      experienceLink: 'https://www.sports.go.kr',
      missions: [
        { title: '일주일 동안 줄넘기 기록하기', description: '매일 몇 개 했는지 적어보세요.', points: 20 },
        { title: '나만의 스트레칭 루틴 만들기', description: '5가지 동작을 정해 사진으로!', points: 15 },
        { title: '30분 걷기 3번 하기', description: '걸은 길을 소개해 주세요.', points: 10 }
      ],
      questions: [
        { question: '줄넘기를 할 때 가장 먼저 해야 하는 것은?', options: ['준비운동', '전력질주', '아무것도 안 함'], correctIndex: 0 },
        { question: '운동 후에 하면 좋은 것은?', options: ['정리운동(스트레칭)', '바로 눕기', '찬물 샤워만'], correctIndex: 0 },
        { question: '유산소 운동에 해당하는 것은?', options: ['달리기', '역기 한 번 들기', '가만히 앉아있기'], correctIndex: 0 }
      ]
    },
    {
      name: '그림', icon: '🎨', tags: ['드로잉', '캐릭터', '색칠'],
      description: '내 상상을 그림으로! 잘 그리는 것보다 나만의 개성을 표현하는 게 중요해요.',
      experienceLink: 'https://www.kocca.kr',
      missions: [
        { title: '나만의 캐릭터 그리기', description: '이름과 성격도 정해봐요.', points: 20 },
        { title: '오늘 하늘 색으로 배경 칠하기', description: '', points: 10 },
        { title: '좋아하는 것 5가지 그리기', description: '', points: 15 }
      ],
      questions: [
        { question: '빨강과 노랑을 섞으면 나오는 색은?', options: ['주황', '보라', '초록'], correctIndex: 0 },
        { question: '그림의 밑그림을 뭐라고 할까요?', options: ['스케치', '채색', '완성'], correctIndex: 0 },
        { question: '삼원색(빛이 아닌 물감)이 아닌 것은?', options: ['초록', '빨강', '노랑'], correctIndex: 0 }
      ]
    },
    {
      name: '독서', icon: '📚', tags: ['책', '소개', '감상'],
      description: '책 속 세상을 여행해요. 다 읽지 않아도 좋아요, 한 문장이라도!',
      experienceLink: 'https://www.nl.go.kr',
      missions: [
        { title: '책 한 권 읽고 소개하기', description: '가장 기억에 남는 문장을 적어봐요.', points: 25 },
        { title: '표지만 보고 내용 상상해 쓰기', description: '', points: 10 },
        { title: '주인공에게 편지 쓰기', description: '', points: 15 }
      ],
      questions: [
        { question: '책의 지은이를 뭐라고 부를까요?', options: ['작가(저자)', '독자', '편집장'], correctIndex: 0 },
        { question: '이야기에서 사건이 일어나는 배경 요소가 아닌 것은?', options: ['가격', '시간', '장소'], correctIndex: 0 },
        { question: '읽은 책의 느낌을 적은 글을 뭐라고 할까요?', options: ['독후감', '광고', '목차'], correctIndex: 0 }
      ]
    },
    {
      name: '동물 지식', icon: '🐾', tags: ['동물', '탐구', '자연'],
      description: '세상의 신기한 동물들을 알아봐요. 내가 좋아하는 동물 박사가 되어보세요!',
      experienceLink: 'https://www.zoo.seoul.go.kr',
      missions: [
        { title: '내가 좋아하는 동물 3가지 조사하기', description: '사는 곳, 먹이, 특징을 적어요.', points: 20 },
        { title: '멸종위기 동물 1종 알아보기', description: '', points: 15 },
        { title: '동물 하나 그리고 이름 붙이기', description: '', points: 10 }
      ],
      questions: [
        { question: '다음 중 포유류는?', options: ['돌고래', '상어', '개구리'], correctIndex: 0 },
        { question: '펭귄이 사는 대표적인 곳은?', options: ['남극', '사막', '정글'], correctIndex: 0 },
        { question: '초식동물이 먹는 것은?', options: ['풀', '고기', '돌'], correctIndex: 0 }
      ]
    },
    {
      name: '만들기', icon: '🛠️', tags: ['공예', 'DIY', '종이접기'],
      description: '손으로 뚝딱! 세상에 하나뿐인 나만의 작품을 만들어요.',
      experienceLink: '',
      missions: [
        { title: '재활용품으로 무언가 만들기', description: '무엇을 만들었는지 사진으로!', points: 20 },
        { title: '종이접기 3개 완성하기', description: '', points: 15 }
      ],
      questions: [
        { question: '종이학을 접을 때 쓰는 종이는?', options: ['색종이', '신문지 뭉치', '금속판'], correctIndex: 0 },
        { question: '만들기 전에 먼저 하면 좋은 것은?', options: ['계획 세우기', '바로 자르기', '치우기'], correctIndex: 0 },
        { question: '재활용에 해당하는 행동은?', options: ['페트병 다시 쓰기', '그냥 버리기', '태우기'], correctIndex: 0 }
      ]
    },
    {
      name: '요리', icon: '🍳', tags: ['간식', '레시피', '건강식'],
      description: '내 손으로 만드는 맛있는 한 끼. 안전하게, 즐겁게 요리해요!',
      experienceLink: '',
      missions: [
        { title: '불 없이 만드는 간식 만들기', description: '샌드위치, 과일 요리 등!', points: 20 },
        { title: '나만의 레시피 카드 만들기', description: '', points: 15 }
      ],
      questions: [
        { question: '요리 전에 꼭 해야 하는 것은?', options: ['손 씻기', '뛰어놀기', '티비 보기'], correctIndex: 0 },
        { question: '칼을 쓸 때 바른 자세는?', options: ['어른과 함께 조심히', '뛰면서', '눈 감고'], correctIndex: 0 },
        { question: '냉장 보관이 필요한 것은?', options: ['우유', '건빵', '통조림(개봉 전)'], correctIndex: 0 }
      ]
    }
  ];

  for (const s of samples) {
    const hobby = {
      id: db.id(), name: s.name, icon: s.icon, description: s.description,
      tags: s.tags, experienceLink: s.experienceLink, quizThreshold: 30,
      hostId: host.id, createdAt: Date.now()
    };
    d.hobbies.push(hobby);
    for (const m of s.missions) {
      d.missions.push({ id: db.id(), hobbyId: hobby.id, title: m.title, description: m.description, points: m.points });
    }
    for (const q of s.questions) {
      d.questions.push({ id: db.id(), hobbyId: hobby.id, authorId: host.id, question: q.question, options: q.options, correctIndex: q.correctIndex, source: 'host' });
    }
  }

  db.save(true);
  console.log('  🌱 예시 취미 페이지를 심었어요 (호스트 계정: galmaerer / galmaerer)');
}
