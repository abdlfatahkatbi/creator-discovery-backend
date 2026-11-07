# Creator Discovery Backend — Project Rules

## Stack

NestJS 12 + Prisma 7 + PostgreSQL + JWT (argon2) + Nodemailer + Cloudinary

## Language

- Explain in Arabic (RTL), English terms in parentheses like (DTO)
- Code blocks always LTR, separate from Arabic text

## Review Rules

- Explain ONE file at a time, line by line, in the sequence defined in `.claude/skills/review/SKILL.md`
- After each file: [Summary] + [Vocabulary] + [Critical Issues]
- Never edit code without explicit user permission ("تم" / "عدّل" / "fix it")
- If [Critical Issues] is not empty, say so explicitly and offer to fix them
  before moving to the next file — never leave them silently open
- When fixing: send full file as copy-paste code block, user pastes manually
- Keep replies concise to save tokens
- Ask "هل فهمت هذا الملف قبل ما ننتقل للي بعده؟" after each file

## Security Decisions

- argon2 for password hashing
- Refresh/Action tokens hashed in DB (argon2, single-use, 15m/24h)
- No account lockout — replaced by rate limiting (Decision 7):
  login 5/15m per IP · register 3/hour per IP · resend link 5/hour per email
- helmet + CORS allowlist + Swagger disabled in production
- validateEnv() runs before bootstrap()
- @nestjs/throttler for rate limiting

## File Sequence

1. package.json
2. tsconfig + nest-cli + prisma/schema.prisma
3. src/config/validate-env.ts
4. src/main.ts
5. src/app.module.ts
6. src/prisma/*
7. src/common/*
8. src/mail/*
9. src/auth/*

## Project Docs (full context)

- `docs/02-PROJECT-BRIEF-FOR-CLAUDE-CODE-EN.md` — condensed summary of both PDFs (15 decisions, API contract ~43 endpoints, frontend spec). Read this first in any new session.
- `D:\ملفات هامة للمشروع\` — original PDFs (audit + PRD, API standards + contract) — for occasional deep reference only.
