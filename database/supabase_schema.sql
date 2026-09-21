-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  username text NOT NULL UNIQUE,
  full_name text NOT NULL,
  state text NOT NULL,
  lga text NOT NULL,
  class_level text,
  is_paid boolean DEFAULT false,
  trial_start_date timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  email text UNIQUE,
  subscription_tier text DEFAULT 'FREE'::text,
  ai_feature_access boolean DEFAULT false,
  selected_exam_body text,
  selected_subjects ARRAY DEFAULT ARRAY[]::text[],
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.devices (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  device_fingerprint text NOT NULL UNIQUE,
  first_seen_at timestamp with time zone DEFAULT now(),
  is_locked boolean DEFAULT false,
  CONSTRAINT devices_pkey PRIMARY KEY (id),
  CONSTRAINT devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.licenses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  device_fingerprint text NOT NULL,
  payment_reference text NOT NULL UNIQUE,
  amount_kobo integer NOT NULL,
  paid_at timestamp with time zone DEFAULT now(),
  is_active boolean DEFAULT true,
  CONSTRAINT licenses_pkey PRIMARY KEY (id),
  CONSTRAINT licenses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.questions (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  exam_body text NOT NULL,
  institution_id bigint,
  year integer NOT NULL,
  subject text NOT NULL,
  topic text,
  question_text text NOT NULL,
  option_a text NOT NULL,
  option_b text NOT NULL,
  option_c text NOT NULL,
  option_d text NOT NULL,
  option_e text,
  correct_option text NOT NULL,
  explanation text,
  instruction text,
  passage text,
  passage_group integer,
  ai_explanation text,
  syllabus_source text,
  CONSTRAINT questions_pkey PRIMARY KEY (id)
);
CREATE TABLE public.competition_seasons (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  jamb_year text NOT NULL,
  starts_at timestamp with time zone NOT NULL,
  ends_at timestamp with time zone NOT NULL,
  seconds_per_question integer NOT NULL DEFAULT 60,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  ai_guidance_enabled boolean DEFAULT true,
  CONSTRAINT competition_seasons_pkey PRIMARY KEY (id)
);
CREATE TABLE public.competition_tiers (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  season_id uuid,
  tier_number integer NOT NULL,
  promotion_points numeric NOT NULL,
  survival_points numeric NOT NULL,
  is_entry_tier boolean DEFAULT false,
  CONSTRAINT competition_tiers_pkey PRIMARY KEY (id),
  CONSTRAINT competition_tiers_season_id_fkey FOREIGN KEY (season_id) REFERENCES public.competition_seasons(id)
);
CREATE TABLE public.competition_participants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  season_id uuid,
  user_id uuid,
  jamb_reg_number text NOT NULL UNIQUE,
  course_of_study text NOT NULL,
  subject_english text NOT NULL DEFAULT 'English Language'::text,
  subject_2 text NOT NULL,
  subject_3 text NOT NULL,
  subject_4 text NOT NULL,
  current_tier integer NOT NULL,
  demotions_count integer NOT NULL DEFAULT 0,
  registered_at timestamp with time zone DEFAULT now(),
  last_tier_change_at timestamp with time zone DEFAULT now(),
  CONSTRAINT competition_participants_pkey PRIMARY KEY (id),
  CONSTRAINT competition_participants_season_id_fkey FOREIGN KEY (season_id) REFERENCES public.competition_seasons(id),
  CONSTRAINT competition_participants_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.competition_tier_progress (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  participant_id uuid,
  tier_number integer NOT NULL,
  attempts_remaining integer NOT NULL DEFAULT 3,
  total_attempts_lifetime integer NOT NULL DEFAULT 0,
  total_correct_lifetime integer NOT NULL DEFAULT 0,
  total_missed_lifetime integer NOT NULL DEFAULT 0,
  latest_score numeric NOT NULL DEFAULT 0,
  promoted_with_score numeric,
  total_time_ms_lifetime bigint NOT NULL DEFAULT 0,
  total_wrong_lifetime integer NOT NULL DEFAULT 0,
  CONSTRAINT competition_tier_progress_pkey PRIMARY KEY (id),
  CONSTRAINT competition_tier_progress_participant_id_fkey FOREIGN KEY (participant_id) REFERENCES public.competition_participants(id)
);
CREATE TABLE public.competition_attempts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  participant_id uuid,
  tier_number integer NOT NULL,
  total_points numeric NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  missed_count integer NOT NULL DEFAULT 0,
  wrong_count integer NOT NULL DEFAULT 0,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  promoted boolean DEFAULT false,
  CONSTRAINT competition_attempts_pkey PRIMARY KEY (id),
  CONSTRAINT competition_attempts_participant_id_fkey FOREIGN KEY (participant_id) REFERENCES public.competition_participants(id)
);
CREATE TABLE public.competition_answers (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  attempt_id uuid,
  question_id bigint,
  subject text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  is_missed boolean NOT NULL DEFAULT false,
  points_earned numeric NOT NULL DEFAULT 0,
  time_taken_ms integer,
  answered_at timestamp with time zone DEFAULT now(),
  CONSTRAINT competition_answers_pkey PRIMARY KEY (id),
  CONSTRAINT competition_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.competition_attempts(id),
  CONSTRAINT competition_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.admins (
  user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT admins_pkey PRIMARY KEY (user_id),
  CONSTRAINT admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.broadcast_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT broadcast_messages_pkey PRIMARY KEY (id)
);
CREATE TABLE public.affiliates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  referral_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active'::text,
  bank_code text,
  bank_name text,
  account_number text,
  account_name text,
  paystack_recipient_code text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT affiliates_pkey PRIMARY KEY (id),
  CONSTRAINT affiliates_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.commission_settings (
  id integer NOT NULL DEFAULT 1 CHECK (id = 1),
  commission_type text NOT NULL DEFAULT 'percentage'::text,
  commission_value numeric NOT NULL DEFAULT 10,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT commission_settings_pkey PRIMARY KEY (id)
);
CREATE TABLE public.referred_students (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL,
  student_id uuid NOT NULL UNIQUE,
  referral_code_used text NOT NULL,
  has_paid boolean DEFAULT false,
  paid_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT referred_students_pkey PRIMARY KEY (id),
  CONSTRAINT referred_students_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.affiliates(id),
  CONSTRAINT referred_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES auth.users(id)
);
CREATE TABLE public.affiliate_earnings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL,
  student_id uuid NOT NULL,
  amount numeric NOT NULL,
  commission_type text NOT NULL,
  commission_value numeric NOT NULL,
  student_payment_amount numeric NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT affiliate_earnings_pkey PRIMARY KEY (id),
  CONSTRAINT affiliate_earnings_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.affiliates(id),
  CONSTRAINT affiliate_earnings_student_id_fkey FOREIGN KEY (student_id) REFERENCES auth.users(id)
);
CREATE TABLE public.affiliate_withdrawals (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  paystack_transfer_code text,
  failure_reason text,
  requested_at timestamp with time zone DEFAULT now(),
  processed_at timestamp with time zone,
  CONSTRAINT affiliate_withdrawals_pkey PRIMARY KEY (id),
  CONSTRAINT affiliate_withdrawals_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.affiliates(id)
);
CREATE TABLE public.student_selections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  exam_body text NOT NULL,
  selected_subjects ARRAY NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT student_selections_pkey PRIMARY KEY (id),
  CONSTRAINT student_selections_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.user_subscription (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  tier text NOT NULL DEFAULT 'FREE'::text,
  subscription_start timestamp with time zone DEFAULT now(),
  subscription_end timestamp with time zone,
  payment_date timestamp with time zone,
  amount_paid numeric,
  payment_reference text,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_subscription_pkey PRIMARY KEY (id),
  CONSTRAINT user_subscription_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.study_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subject text NOT NULL,
  topic text NOT NULL,
  session_type text NOT NULL DEFAULT 'learning'::text,
  questions_asked integer DEFAULT 0,
  correct_count integer DEFAULT 0,
  accuracy numeric DEFAULT 0,
  duration_minutes integer,
  tokens_used integer DEFAULT 0,
  started_at timestamp with time zone DEFAULT now(),
  ended_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT study_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT study_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.ai_explanations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  question_id bigint NOT NULL UNIQUE,
  explanation_text text NOT NULL,
  generated_by text DEFAULT 'gemini'::text,
  tokens_used integer,
  cached_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT ai_explanations_pkey PRIMARY KEY (id),
  CONSTRAINT ai_explanations_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.ad_impressions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  ad_type text NOT NULL,
  placement text NOT NULL,
  clicked boolean DEFAULT false,
  clicked_at timestamp with time zone,
  timestamp timestamp with time zone DEFAULT now(),
  CONSTRAINT ad_impressions_pkey PRIMARY KEY (id),
  CONSTRAINT ad_impressions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.competition_ai_guidance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  competition_season_id uuid NOT NULL,
  ai_recommendation text NOT NULL,
  topics_to_focus ARRAY DEFAULT ARRAY[]::text[],
  predicted_score numeric,
  last_updated timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT competition_ai_guidance_pkey PRIMARY KEY (id),
  CONSTRAINT competition_ai_guidance_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT competition_ai_guidance_season_id_fkey FOREIGN KEY (competition_season_id) REFERENCES public.competition_seasons(id)
);
CREATE TABLE public.exam_bodies (
  id text NOT NULL,
  name text NOT NULL,
  full_name text NOT NULL,
  icon text NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT exam_bodies_pkey PRIMARY KEY (id)
);
CREATE TABLE public.subjects (
  id bigint NOT NULL DEFAULT nextval('subjects_id_seq'::regclass),
  exam_body_id text NOT NULL,
  name text NOT NULL,
  order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT subjects_pkey PRIMARY KEY (id),
  CONSTRAINT subjects_exam_body_id_fkey FOREIGN KEY (exam_body_id) REFERENCES public.exam_bodies(id)
);
CREATE TABLE public.institutions (
  id bigint NOT NULL DEFAULT nextval('institutions_id_seq'::regclass),
  name text NOT NULL,
  abbreviation text,
  category text NOT NULL,
  state text,
  has_post_utme boolean DEFAULT true,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT institutions_pkey PRIMARY KEY (id)
);
CREATE TABLE public.study_explanations (
  id bigint NOT NULL DEFAULT nextval('study_explanations_id_seq'::regclass),
  question_id bigint NOT NULL UNIQUE,
  ai_explanation text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT study_explanations_pkey PRIMARY KEY (id),
  CONSTRAINT study_explanations_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id)
);
CREATE TABLE public.activation_codes (
  id bigint NOT NULL DEFAULT nextval('activation_codes_id_seq'::regclass),
  code text NOT NULL UNIQUE,
  subscription_tier text NOT NULL,
  duration_months integer,
  amount_paid numeric,
  created_at timestamp without time zone DEFAULT now(),
  used_at timestamp without time zone,
  used_by_user_id uuid,
  is_active boolean DEFAULT true,
  notes text,
  CONSTRAINT activation_codes_pkey PRIMARY KEY (id),
  CONSTRAINT activation_codes_used_by_user_id_fkey FOREIGN KEY (used_by_user_id) REFERENCES auth.users(id)
);