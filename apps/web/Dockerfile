# صورة الموقع ولوحة التحكم لـ Railway (أو أي منصة Docker). البناء من جذر المستودع:
#   docker build -f apps/web/Dockerfile -t qfx-web .
# الناتج خادم Next مستقل (standalone) ~150MB ذاكرة — أرخص ما يمكن على Railway.
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/bot/package.json apps/bot/
RUN npm ci -w @qfx/web -w @qfx/shared --include-workspace-root
COPY packages/shared packages/shared
COPY apps/web apps/web
# متغيرات NEXT_PUBLIC_* تُدمج وقت البناء — Railway يمررها كـ build args إذا عُرِّفت هنا
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_BROKER_NAME
ARG NEXT_PUBLIC_IB_REFERRAL_URL
ARG NEXT_PUBLIC_TELEGRAM_CHANNEL_URL
ARG NEXT_PUBLIC_MYFXBOOK_URL
ARG NEXT_PUBLIC_SAME_AS
ARG NEXT_PUBLIC_SITE_THEME
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ARG NEXT_PUBLIC_ANALYTICS
ARG NEXT_PUBLIC_PLAUSIBLE_DOMAIN
ARG NEXT_PUBLIC_PLAUSIBLE_SRC
ARG NEXT_PUBLIC_UMAMI_SRC
ARG NEXT_PUBLIC_UMAMI_WEBSITE_ID
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_SENTRY_ENV
ARG NEXT_PUBLIC_SENTRY_TRACES
# البناء بدون قاعدة بيانات (شبكة Railway الخاصة غير متاحة وقت البناء): الصفحات تُبنى فارغة لا وهمية،
# وتُملأ عند الإقلاع تلقائياً
ENV NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1 QFX_REQUIRE_DB=1
RUN npm run build -w @qfx/web

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 QFX_REQUIRE_DB=1 \
    NODE_OPTIONS=--max-old-space-size=384
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
# مخطط قاعدة البيانات — يُطبّق عند الإقلاع
COPY --chown=node:node db/migrations ./db/migrations
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
