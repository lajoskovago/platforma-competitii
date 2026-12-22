
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "auto_confirm_until": string | null,"id": boolean,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_confirm_until"?: string | null,"id"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "auto_confirm_until"?: string | null,"id"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"arena_answers": {
                  Row: {
                    "answer": NonNullable<Json>,"answered_at": string,"correct": boolean | null,"ms": number,"player_id": string,"points": number,"question_id": string,"session_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": NonNullable<Json>,"answered_at"?: string,"correct"?: boolean | null,"ms": number,"player_id": string,"points"?: number,"question_id": string,"session_id": string
                  }
                  Update: {
                    "answer"?: NonNullable<Json>,"answered_at"?: string,"correct"?: boolean | null,"ms"?: number,"player_id"?: string,"points"?: number,"question_id"?: string,"session_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "arena_answers_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "arena_players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_answers_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "arena_questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_answers_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "arena_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"arena_players": {
                  Row: {
                    "id": string,"joined_at": string,"kicked": boolean,"nickname": string,"prize_code": string | null,"session_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"joined_at"?: string,"kicked"?: boolean,"nickname": string,"prize_code"?: string | null,"session_id": string,"token_hash": string
                  }
                  Update: {
                    "id"?: string,"joined_at"?: string,"kicked"?: boolean,"nickname"?: string,"prize_code"?: string | null,"session_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "arena_players_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "arena_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"arena_questions": {
                  Row: {
                    "correct": (number)[],"created_at": string,"id": string,"image_path": string | null,"kind": string,"number_answer": number | null,"number_tolerance": number | null,"options": (string)[],"points": number,"position": number,"prompt": string,"quiz_id": string,"time_limit": number
                  }
                  ComputedFields: never
                  Insert: {
                    "correct"?: (number)[],"created_at"?: string,"id"?: string,"image_path"?: string | null,"kind": string,"number_answer"?: number | null,"number_tolerance"?: number | null,"options"?: (string)[],"points"?: number,"position"?: number,"prompt": string,"quiz_id": string,"time_limit"?: number
                  }
                  Update: {
                    "correct"?: (number)[],"created_at"?: string,"id"?: string,"image_path"?: string | null,"kind"?: string,"number_answer"?: number | null,"number_tolerance"?: number | null,"options"?: (string)[],"points"?: number,"position"?: number,"prompt"?: string,"quiz_id"?: string,"time_limit"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "arena_questions_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "arena_quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"arena_quizzes": {
                  Row: {
                    "club_id": string,"created_at": string,"created_by": string | null,"id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "club_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "arena_quizzes_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_quizzes_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_quizzes_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "arena_quizzes_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "arena_quizzes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_quizzes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"arena_sessions": {
                  Row: {
                    "club_id": string,"created_at": string,"current_index": number,"ended_at": string | null,"host_id": string | null,"id": string,"pin": string,"question_started_at": string | null,"quiz_id": string,"status": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"created_at"?: string,"current_index"?: number,"ended_at"?: string | null,"host_id"?: string | null,"id"?: string,"pin": string,"question_started_at"?: string | null,"quiz_id": string,"status"?: string,"version"?: number
                  }
                  Update: {
                    "club_id"?: string,"created_at"?: string,"current_index"?: number,"ended_at"?: string | null,"host_id"?: string | null,"id"?: string,"pin"?: string,"question_started_at"?: string | null,"quiz_id"?: string,"status"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "arena_sessions_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_sessions_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_sessions_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "arena_sessions_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "arena_sessions_host_id_fkey"
      columns: ["host_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_sessions_host_id_fkey"
      columns: ["host_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "arena_sessions_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "arena_quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "code": string,"id": string,"name": string,"organiser": string | null,"scope": Database["public"]['Enums']["category_scope"],"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"id"?: string,"name": string,"organiser"?: string | null,"scope"?: Database["public"]['Enums']["category_scope"],"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"id"?: string,"name"?: string,"organiser"?: string | null,"scope"?: Database["public"]['Enums']["category_scope"],"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "categories_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"club_albums": {
                  Row: {
                    "club_id": string,"created_at": string,"created_by": string | null,"id": string,"taken_on": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"taken_on"?: string | null,"title": string
                  }
                  Update: {
                    "club_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"taken_on"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_albums_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_albums_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_albums_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_albums_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_albums_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_albums_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_managers": {
                  Row: {
                    "club_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"user_id": string
                  }
                  Update: {
                    "club_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_managers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_managers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_managers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_managers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_managers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_managers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_marketers": {
                  Row: {
                    "added_at": string,"added_by": string | null,"club_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string | null,"club_id": string,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string | null,"club_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_marketers_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_marketers_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_marketers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_marketers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_marketers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_marketers_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_marketers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_marketers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_photos": {
                  Row: {
                    "album_id": string,"caption": string | null,"club_id": string,"created_at": string,"height": number | null,"id": string,"path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "album_id": string,"caption"?: string | null,"club_id": string,"created_at"?: string,"height"?: number | null,"id"?: string,"path": string,"width"?: number | null
                  }
                  Update: {
                    "album_id"?: string,"caption"?: string | null,"club_id"?: string,"created_at"?: string,"height"?: number | null,"id"?: string,"path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_photos_album_id_fkey"
      columns: ["album_id"]
isOneToOne: false
      referencedRelation: "club_albums"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_photos_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_photos_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_photos_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_photos_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    }
                  ]
                },"club_post_reports": {
                  Row: {
                    "created_at": string,"id": string,"ip_hash": string | null,"post_id": string,"reason": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"ip_hash"?: string | null,"post_id": string,"reason": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"ip_hash"?: string | null,"post_id"?: string,"reason"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_post_reports_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "club_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_post_reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_post_reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_posts": {
                  Row: {
                    "body": string,"club_id": string,"created_at": string,"created_by": string | null,"hidden_at": string | null,"hidden_by": string | null,"hidden_reason": string | null,"id": string,"image_path": string | null,"notified_at": string | null,"report_count": number,"team_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"club_id": string,"created_at"?: string,"created_by"?: string | null,"hidden_at"?: string | null,"hidden_by"?: string | null,"hidden_reason"?: string | null,"id"?: string,"image_path"?: string | null,"notified_at"?: string | null,"report_count"?: number,"team_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"club_id"?: string,"created_at"?: string,"created_by"?: string | null,"hidden_at"?: string | null,"hidden_by"?: string | null,"hidden_reason"?: string | null,"id"?: string,"image_path"?: string | null,"notified_at"?: string | null,"report_count"?: number,"team_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_posts_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_posts_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_posts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_hidden_by_fkey"
      columns: ["hidden_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_hidden_by_fkey"
      columns: ["hidden_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_posts_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "club_posts_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "club_posts_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"club_sponsors": {
                  Row: {
                    "club_id": string,"id": string,"logo_path": string | null,"name": string,"position": number,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"id"?: string,"logo_path"?: string | null,"name": string,"position"?: number,"url"?: string | null
                  }
                  Update: {
                    "club_id"?: string,"id"?: string,"logo_path"?: string | null,"name"?: string,"position"?: number,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_sponsors_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_sponsors_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "club_sponsors_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "club_sponsors_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    }
                  ]
                },"clubs": {
                  Row: {
                    "about": string | null,"city": string | null,"color_accent": string | null,"color_primary": string | null,"contact_email": string | null,"contact_phone": string | null,"cover_path": string | null,"created_at": string,"facebook": string | null,"founded": number | null,"id": string,"instagram": string | null,"logo_path": string | null,"name": string,"needs_review": boolean,"page_sections": (string)[],"page_style": string,"page_updated_at": string | null,"recruit_contact": string | null,"recruit_on": boolean,"recruit_text": string | null,"region": Database["public"]['Enums']["region"] | null,"slug": string,"tiktok": string | null,"website": string | null,"youtube": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"city"?: string | null,"color_accent"?: string | null,"color_primary"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"cover_path"?: string | null,"created_at"?: string,"facebook"?: string | null,"founded"?: number | null,"id"?: string,"instagram"?: string | null,"logo_path"?: string | null,"name": string,"needs_review"?: boolean,"page_sections"?: (string)[],"page_style"?: string,"page_updated_at"?: string | null,"recruit_contact"?: string | null,"recruit_on"?: boolean,"recruit_text"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"slug"?: string,"tiktok"?: string | null,"website"?: string | null,"youtube"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"city"?: string | null,"color_accent"?: string | null,"color_primary"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"cover_path"?: string | null,"created_at"?: string,"facebook"?: string | null,"founded"?: number | null,"id"?: string,"instagram"?: string | null,"logo_path"?: string | null,"name"?: string,"needs_review"?: boolean,"page_sections"?: (string)[],"page_style"?: string,"page_updated_at"?: string | null,"recruit_contact"?: string | null,"recruit_on"?: boolean,"recruit_text"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"slug"?: string,"tiktok"?: string | null,"website"?: string | null,"youtube"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"coach_document_files": {
                  Row: {
                    "id": string,"kind": string,"mime": string,"path": string,"size": number,"uploaded_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": string,"mime": string,"path": string,"size": number,"uploaded_at"?: string,"user_id": string
                  }
                  Update: {
                    "id"?: string,"kind"?: string,"mime"?: string,"path"?: string,"size"?: number,"uploaded_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coach_document_files_user_id_kind_fkey"
      columns: ["user_id","kind"]
isOneToOne: false
      referencedRelation: "coach_documents"
      referencedColumns: ["user_id","kind"]
    }
                  ]
                },"coach_documents": {
                  Row: {
                    "kind": string,"number": string | null,"updated_at": string,"user_id": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": string,"number"?: string | null,"updated_at"?: string,"user_id": string,"valid_until"?: string | null
                  }
                  Update: {
                    "kind"?: string,"number"?: string | null,"updated_at"?: string,"user_id"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coach_documents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coach_documents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"coach_notices": {
                  Row: {
                    "key": string,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"sent_at"?: string
                  }
                  Update: {
                    "key"?: string,"sent_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"competition_stages": {
                  Row: {
                    "competition_id": string,"created_at": string,"id": string,"kind": string,"legs": number,"name": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "competition_id": string,"created_at"?: string,"id"?: string,"kind": string,"legs"?: number,"name": string,"position"?: number
                  }
                  Update: {
                    "competition_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"legs"?: number,"name"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "public_competitions"
      referencedColumns: ["id"]
    }
                  ]
                },"competitions": {
                  Row: {
                    "about": string | null,"accent": string | null,"banner_path": string | null,"category_id": string,"created_at": string,"id": string,"logo_path": string | null,"name": string,"organiser": string,"season": string,"slug": string,"sort_order": number,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"accent"?: string | null,"banner_path"?: string | null,"category_id": string,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name": string,"organiser": string,"season"?: string,"slug": string,"sort_order"?: number,"status"?: string
                  }
                  Update: {
                    "about"?: string | null,"accent"?: string | null,"banner_path"?: string | null,"category_id"?: string,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name"?: string,"organiser"?: string,"season"?: string,"slug"?: string,"sort_order"?: number,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "competitions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competitions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "competitions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "competitions_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "competitions_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"consent_links": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"player_id": string,"token": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"player_id": string,"token"?: string,"used_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"player_id"?: string,"token"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "consent_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consent_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consent_links_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"contact_messages": {
                  Row: {
                    "answered_at": string | null,"answered_by": string | null,"created_at": string,"email": string,"id": string,"ip_hash": string | null,"message": string,"name": string,"organisation": string | null,"phone": string | null,"topic": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"answered_by"?: string | null,"created_at"?: string,"email": string,"id"?: string,"ip_hash"?: string | null,"message": string,"name": string,"organisation"?: string | null,"phone"?: string | null,"topic": string,"user_id"?: string | null
                  }
                  Update: {
                    "answered_at"?: string | null,"answered_by"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"ip_hash"?: string | null,"message"?: string,"name"?: string,"organisation"?: string | null,"phone"?: string | null,"topic"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contact_messages_answered_by_fkey"
      columns: ["answered_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contact_messages_answered_by_fkey"
      columns: ["answered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contact_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contact_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"external_clubs": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "external_clubs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "external_clubs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fan_notices": {
                  Row: {
                    "game_id": string,"kind": string,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": string,"kind": string,"sent_at"?: string
                  }
                  Update: {
                    "game_id"?: string,"kind"?: string,"sent_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fan_notices_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fan_notices_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_rates": {
                  Row: {
                    "amount": number,"category_id": string,"position": Database["public"]['Enums']["official_position"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category_id": string,"position": Database["public"]['Enums']["official_position"],"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"category_id"?: string,"position"?: Database["public"]['Enums']["official_position"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_rates_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_rates_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "fee_rates_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    }
                  ]
                },"feedback": {
                  Row: {
                    "created_at": string,"device": string | null,"id": string,"kind": string,"message": string,"page": string | null,"resolved_at": string | null,"resolved_by": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"device"?: string | null,"id"?: string,"kind": string,"message": string,"page"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"device"?: string | null,"id"?: string,"kind"?: string,"message"?: string,"page"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedback_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_charges": {
                  Row: {
                    "away_amount": number | null,"away_paid_note": string | null,"away_paid_on": string | null,"game_id": string,"home_amount": number | null,"home_paid_note": string | null,"home_paid_on": string | null,"payer": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "away_amount"?: number | null,"away_paid_note"?: string | null,"away_paid_on"?: string | null,"game_id": string,"home_amount"?: number | null,"home_paid_note"?: string | null,"home_paid_on"?: string | null,"payer"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "away_amount"?: number | null,"away_paid_note"?: string | null,"away_paid_on"?: string | null,"game_id"?: string,"home_amount"?: number | null,"home_paid_note"?: string | null,"home_paid_on"?: string | null,"payer"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_charges_game_id_fkey"
      columns: ["game_id"]
isOneToOne: true
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_charges_game_id_fkey"
      columns: ["game_id"]
isOneToOne: true
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    }
                  ]
                },"game_officials": {
                  Row: {
                    "fee_override": number | null,"game_id": string,"id": string,"nominated_at": string,"nominated_by": string | null,"position": Database["public"]['Enums']["official_position"],"reason": string | null,"reminder_sent_at": string | null,"responded_at": string | null,"self_invoiced": boolean,"status": Database["public"]['Enums']["nomination_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fee_override"?: number | null,"game_id": string,"id"?: string,"nominated_at"?: string,"nominated_by"?: string | null,"position": Database["public"]['Enums']["official_position"],"reason"?: string | null,"reminder_sent_at"?: string | null,"responded_at"?: string | null,"self_invoiced"?: boolean,"status"?: Database["public"]['Enums']["nomination_status"],"user_id": string
                  }
                  Update: {
                    "fee_override"?: number | null,"game_id"?: string,"id"?: string,"nominated_at"?: string,"nominated_by"?: string | null,"position"?: Database["public"]['Enums']["official_position"],"reason"?: string | null,"reminder_sent_at"?: string | null,"responded_at"?: string | null,"self_invoiced"?: boolean,"status"?: Database["public"]['Enums']["nomination_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_officials_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_officials_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_officials_nominated_by_fkey"
      columns: ["nominated_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_officials_nominated_by_fkey"
      columns: ["nominated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_officials_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_officials_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_roster_signatures": {
                  Row: {
                    "fingerprint": string,"game_id": string,"image": string,"name": string,"signed_at": string,"team_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "fingerprint": string,"game_id": string,"image": string,"name": string,"signed_at"?: string,"team_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "fingerprint"?: string,"game_id"?: string,"image"?: string,"name"?: string,"signed_at"?: string,"team_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_roster_signatures_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_roster_signatures_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_roster_signatures_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "game_roster_signatures_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "game_roster_signatures_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_roster_signatures_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_roster_signatures_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_rosters": {
                  Row: {
                    "added_at": string,"added_by": string | null,"game_id": string,"is_captain": boolean,"is_starter": boolean,"jersey_number": string,"player_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string | null,"game_id": string,"is_captain"?: boolean,"is_starter"?: boolean,"jersey_number": string,"player_id": string,"team_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string | null,"game_id"?: string,"is_captain"?: boolean,"is_starter"?: boolean,"jersey_number"?: string,"player_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_rosters_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_rosters_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_rosters_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_rosters_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_rosters_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_rosters_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "game_rosters_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "game_rosters_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"game_team_staff": {
                  Row: {
                    "assistant_coach": string | null,"game_id": string,"head_coach": string | null,"team_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assistant_coach"?: string | null,"game_id": string,"head_coach"?: string | null,"team_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "assistant_coach"?: string | null,"game_id"?: string,"head_coach"?: string | null,"team_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_team_staff_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_team_staff_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_team_staff_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "game_team_staff_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "game_team_staff_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_team_staff_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_team_staff_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"games": {
                  Row: {
                    "away_external": string | null,"away_label": string | null,"away_score": number | null,"away_team_id": string | null,"category_id": string | null,"competition": Database["public"]['Enums']["game_competition"],"created_at": string,"created_by": string | null,"group_id": string | null,"gym_id": string | null,"home_external": string | null,"home_label": string | null,"home_score": number | null,"home_team_id": string | null,"id": string,"label": string | null,"region": Database["public"]['Enums']["region"] | null,"result_at": string | null,"result_by": string | null,"scoresheet": string | null,"scoresheet_started_at": string | null,"stage_group_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["game_status"],"stream_url": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "away_external"?: string | null,"away_label"?: string | null,"away_score"?: number | null,"away_team_id"?: string | null,"category_id"?: string | null,"competition"?: Database["public"]['Enums']["game_competition"],"created_at"?: string,"created_by"?: string | null,"group_id"?: string | null,"gym_id"?: string | null,"home_external"?: string | null,"home_label"?: string | null,"home_score"?: number | null,"home_team_id"?: string | null,"id"?: string,"label"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"result_at"?: string | null,"result_by"?: string | null,"scoresheet"?: string | null,"scoresheet_started_at"?: string | null,"stage_group_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["game_status"],"stream_url"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "away_external"?: string | null,"away_label"?: string | null,"away_score"?: number | null,"away_team_id"?: string | null,"category_id"?: string | null,"competition"?: Database["public"]['Enums']["game_competition"],"created_at"?: string,"created_by"?: string | null,"group_id"?: string | null,"gym_id"?: string | null,"home_external"?: string | null,"home_label"?: string | null,"home_score"?: number | null,"home_team_id"?: string | null,"id"?: string,"label"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"result_at"?: string | null,"result_by"?: string | null,"scoresheet"?: string | null,"scoresheet_started_at"?: string | null,"stage_group_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["game_status"],"stream_url"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "games_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "games_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "games_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_groups"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "games_gym_id_fkey"
      columns: ["gym_id"]
isOneToOne: false
      referencedRelation: "gyms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_result_by_fkey"
      columns: ["result_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_result_by_fkey"
      columns: ["result_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_stage_group_id_fkey"
      columns: ["stage_group_id"]
isOneToOne: false
      referencedRelation: "public_stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_stage_group_id_fkey"
      columns: ["stage_group_id"]
isOneToOne: false
      referencedRelation: "stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_teams": {
                  Row: {
                    "group_id": string,"seed": number | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"seed"?: number | null,"team_id": string
                  }
                  Update: {
                    "group_id"?: string,"seed"?: number | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_groups"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "confirmed_proposal_id": string | null,"id": string,"name": string,"notes": string | null,"region": Database["public"]['Enums']["region"] | null,"sort_order": number,"tournament_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_proposal_id"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"sort_order"?: number,"tournament_id": string
                  }
                  Update: {
                    "confirmed_proposal_id"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"sort_order"?: number,"tournament_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_confirmed_proposal_fk"
      columns: ["confirmed_proposal_id"]
isOneToOne: false
      referencedRelation: "hosting_proposals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "groups_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["tournament_id"]
    },{
      foreignKeyName: "groups_tournament_id_fkey"
      columns: ["tournament_id"]
isOneToOne: false
      referencedRelation: "tournaments"
      referencedColumns: ["id"]
    }
                  ]
                },"gyms": {
                  Row: {
                    "address": string | null,"city": string,"created_at": string,"created_by": string | null,"id": string,"maps_url": string | null,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"maps_url"?: string | null,"name": string
                  }
                  Update: {
                    "address"?: string | null,"city"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"maps_url"?: string | null,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gyms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gyms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"hosting_proposals": {
                  Row: {
                    "auto_confirmed": boolean,"conditions_accepted_at": string,"conditions_text": string,"confirmed_by_admin": boolean,"created_at": string,"end_date": string | null,"group_id": string,"gym_id": string,"id": string,"notes": string | null,"proposed_by": string | null,"start_date": string,"status": Database["public"]['Enums']["proposal_status"],"team_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_confirmed"?: boolean,"conditions_accepted_at"?: string,"conditions_text": string,"confirmed_by_admin"?: boolean,"created_at"?: string,"end_date"?: string | null,"group_id": string,"gym_id": string,"id"?: string,"notes"?: string | null,"proposed_by"?: string | null,"start_date": string,"status"?: Database["public"]['Enums']["proposal_status"],"team_id": string,"updated_at"?: string
                  }
                  Update: {
                    "auto_confirmed"?: boolean,"conditions_accepted_at"?: string,"conditions_text"?: string,"confirmed_by_admin"?: boolean,"created_at"?: string,"end_date"?: string | null,"group_id"?: string,"gym_id"?: string,"id"?: string,"notes"?: string | null,"proposed_by"?: string | null,"start_date"?: string,"status"?: Database["public"]['Enums']["proposal_status"],"team_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hosting_proposals_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "hosting_proposals_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hosting_proposals_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_groups"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "hosting_proposals_gym_id_fkey"
      columns: ["gym_id"]
isOneToOne: false
      referencedRelation: "gyms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hosting_proposals_proposed_by_fkey"
      columns: ["proposed_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hosting_proposals_proposed_by_fkey"
      columns: ["proposed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hosting_proposals_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "hosting_proposals_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "hosting_proposals_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"impersonation_log": {
                  Row: {
                    "admin_email": string,"admin_id": string | null,"ended_at": string | null,"id": string,"started_at": string,"target_email": string,"target_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_email": string,"admin_id"?: string | null,"ended_at"?: string | null,"id"?: string,"started_at"?: string,"target_email": string,"target_id"?: string | null
                  }
                  Update: {
                    "admin_email"?: string,"admin_id"?: string | null,"ended_at"?: string | null,"id"?: string,"started_at"?: string,"target_email"?: string,"target_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "impersonation_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "impersonation_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "impersonation_log_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "impersonation_log_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"news": {
                  Row: {
                    "body": string,"category_ids": (string)[],"created_at": string,"created_by": string | null,"id": string,"image_path": string | null,"notified_at": string | null,"organiser": string | null,"published": boolean,"published_at": string,"slug": string,"summary": string | null,"tags": (string)[],"team_ids": (string)[],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"category_ids"?: (string)[],"created_at"?: string,"created_by"?: string | null,"id"?: string,"image_path"?: string | null,"notified_at"?: string | null,"organiser"?: string | null,"published"?: boolean,"published_at"?: string,"slug": string,"summary"?: string | null,"tags"?: (string)[],"team_ids"?: (string)[],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"category_ids"?: (string)[],"created_at"?: string,"created_by"?: string | null,"id"?: string,"image_path"?: string | null,"notified_at"?: string | null,"organiser"?: string | null,"published"?: boolean,"published_at"?: string,"slug"?: string,"summary"?: string | null,"tags"?: (string)[],"team_ids"?: (string)[],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "news_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "news_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"official_notices": {
                  Row: {
                    "game_id": string,"kind": string,"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": string,"kind": string,"sent_at"?: string,"user_id": string
                  }
                  Update: {
                    "game_id"?: string,"kind"?: string,"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "official_notices_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_notices_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_notices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_notices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"official_payouts": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"id": string,"note": string | null,"paid_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"note"?: string | null,"paid_on"?: string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"note"?: string | null,"paid_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "official_payouts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_payouts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_payouts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_payouts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"official_unavailability": {
                  Row: {
                    "created_at": string,"end_date": string,"end_time": string | null,"id": string,"note": string | null,"start_date": string,"start_time": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date": string,"end_time"?: string | null,"id"?: string,"note"?: string | null,"start_date": string,"start_time"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string,"end_time"?: string | null,"id"?: string,"note"?: string | null,"start_date"?: string,"start_time"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "official_unavailability_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "official_unavailability_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organiser_roles": {
                  Row: {
                    "city": string | null,"granted_at": string,"granted_by": string | null,"id": string,"organiser": string,"role": Database["public"]['Enums']["organiser_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"granted_at"?: string,"granted_by"?: string | null,"id"?: string,"organiser": string,"role": Database["public"]['Enums']["organiser_role"],"user_id": string
                  }
                  Update: {
                    "city"?: string | null,"granted_at"?: string,"granted_by"?: string | null,"id"?: string,"organiser"?: string,"role"?: Database["public"]['Enums']["organiser_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organiser_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organiser_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organiser_roles_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "organiser_roles_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "organiser_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organiser_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organisers": {
                  Row: {
                    "about": string | null,"accent": string | null,"banner_path": string | null,"code": string,"created_at": string,"created_by": string | null,"kind": string,"logo_path": string | null,"name": string,"published": boolean,"region": Database["public"]['Enums']["region"] | null,"slug": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"accent"?: string | null,"banner_path"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"kind": string,"logo_path"?: string | null,"name": string,"published"?: boolean,"region"?: Database["public"]['Enums']["region"] | null,"slug"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"accent"?: string | null,"banner_path"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"kind"?: string,"logo_path"?: string | null,"name"?: string,"published"?: boolean,"region"?: Database["public"]['Enums']["region"] | null,"slug"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organisers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organisers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"player_consents": {
                  Row: {
                    "collected_by": string | null,"id": string,"image": string,"player_id": string,"relationship": string,"revoked_at": string | null,"revoked_by": string | null,"signed_at": string,"signer_name": string,"signer_phone": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "collected_by"?: string | null,"id"?: string,"image": string,"player_id": string,"relationship": string,"revoked_at"?: string | null,"revoked_by"?: string | null,"signed_at"?: string,"signer_name": string,"signer_phone"?: string | null,"version": string
                  }
                  Update: {
                    "collected_by"?: string | null,"id"?: string,"image"?: string,"player_id"?: string,"relationship"?: string,"revoked_at"?: string | null,"revoked_by"?: string | null,"signed_at"?: string,"signer_name"?: string,"signer_phone"?: string | null,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_consents_collected_by_fkey"
      columns: ["collected_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_consents_collected_by_fkey"
      columns: ["collected_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_consents_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_consents_revoked_by_fkey"
      columns: ["revoked_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_consents_revoked_by_fkey"
      columns: ["revoked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"player_teams": {
                  Row: {
                    "player_id": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "player_id": string,"team_id": string
                  }
                  Update: {
                    "player_id"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_teams_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "player_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "player_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"player_transfers": {
                  Row: {
                    "from_club_id": string | null,"id": string,"moved_at": string,"moved_by": string | null,"player_id": string,"to_club_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "from_club_id"?: string | null,"id"?: string,"moved_at"?: string,"moved_by"?: string | null,"player_id": string,"to_club_id"?: string | null
                  }
                  Update: {
                    "from_club_id"?: string | null,"id"?: string,"moved_at"?: string,"moved_by"?: string | null,"player_id"?: string,"to_club_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_transfers_from_club_id_fkey"
      columns: ["from_club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_from_club_id_fkey"
      columns: ["from_club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_from_club_id_fkey"
      columns: ["from_club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "player_transfers_from_club_id_fkey"
      columns: ["from_club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "player_transfers_moved_by_fkey"
      columns: ["moved_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_moved_by_fkey"
      columns: ["moved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_to_club_id_fkey"
      columns: ["to_club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_to_club_id_fkey"
      columns: ["to_club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "player_transfers_to_club_id_fkey"
      columns: ["to_club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "player_transfers_to_club_id_fkey"
      columns: ["to_club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    }
                  ]
                },"players": {
                  Row: {
                    "birth_date": string | null,"club_id": string,"created_at": string,"created_by": string | null,"first_name": string,"frb_eid": Json | null,"frb_eid_checked_at": string | null,"frb_eid_url": string | null,"frb_licence": string | null,"frb_licence_file": string | null,"frb_licence_uploaded_at": string | null,"frb_licence_valid_until": string | null,"gender": string | null,"id": string,"jersey_number": string | null,"last_name": string,"licence": string | null,"medical_valid_until": string | null,"notes": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_date"?: string | null,"club_id": string,"created_at"?: string,"created_by"?: string | null,"first_name": string,"frb_eid"?: Json | null,"frb_eid_checked_at"?: string | null,"frb_eid_url"?: string | null,"frb_licence"?: string | null,"frb_licence_file"?: string | null,"frb_licence_uploaded_at"?: string | null,"frb_licence_valid_until"?: string | null,"gender"?: string | null,"id"?: string,"jersey_number"?: string | null,"last_name": string,"licence"?: string | null,"medical_valid_until"?: string | null,"notes"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "birth_date"?: string | null,"club_id"?: string,"created_at"?: string,"created_by"?: string | null,"first_name"?: string,"frb_eid"?: Json | null,"frb_eid_checked_at"?: string | null,"frb_eid_url"?: string | null,"frb_licence"?: string | null,"frb_licence_file"?: string | null,"frb_licence_uploaded_at"?: string | null,"frb_licence_valid_until"?: string | null,"gender"?: string | null,"id"?: string,"jersey_number"?: string | null,"last_name"?: string,"licence"?: string | null,"medical_valid_until"?: string | null,"notes"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "players_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "players_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "players_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "players_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "players_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "players_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "can_nominate": boolean,"city": string | null,"club_data_confirmed_at": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"is_referee": boolean,"is_table_official": boolean,"phone": string | null,"region": Database["public"]['Enums']["region"] | null,"role": Database["public"]['Enums']["user_role"],"table_skills": (string)[],"terms_accepted_at": string | null,"terms_version": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "can_nominate"?: boolean,"city"?: string | null,"club_data_confirmed_at"?: string | null,"created_at"?: string,"email": string,"full_name"?: string,"id": string,"is_referee"?: boolean,"is_table_official"?: boolean,"phone"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"role"?: Database["public"]['Enums']["user_role"],"table_skills"?: (string)[],"terms_accepted_at"?: string | null,"terms_version"?: string | null
                  }
                  Update: {
                    "can_nominate"?: boolean,"city"?: string | null,"club_data_confirmed_at"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_referee"?: boolean,"is_table_official"?: boolean,"phone"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"role"?: Database["public"]['Enums']["user_role"],"table_skills"?: (string)[],"terms_accepted_at"?: string | null,"terms_version"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"proposal_responses": {
                  Row: {
                    "proposal_id": string,"reason": string | null,"responded_at": string,"responded_by": string | null,"response": Database["public"]['Enums']["response_kind"],"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "proposal_id": string,"reason"?: string | null,"responded_at"?: string,"responded_by"?: string | null,"response": Database["public"]['Enums']["response_kind"],"team_id": string
                  }
                  Update: {
                    "proposal_id"?: string,"reason"?: string | null,"responded_at"?: string,"responded_by"?: string | null,"response"?: Database["public"]['Enums']["response_kind"],"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "proposal_responses_proposal_id_fkey"
      columns: ["proposal_id"]
isOneToOne: false
      referencedRelation: "hosting_proposals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "proposal_responses_responded_by_fkey"
      columns: ["responded_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "proposal_responses_responded_by_fkey"
      columns: ["responded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "proposal_responses_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "proposal_responses_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "proposal_responses_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"last_used_at": string | null,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"last_used_at"?: string | null,"p256dh": string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"last_used_at"?: string | null,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_attempt_items": {
                  Row: {
                    "answer": boolean | null,"attempt_id": string,"ord": number,"question_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: boolean | null,"attempt_id": string,"ord": number,"question_code": string
                  }
                  Update: {
                    "answer"?: boolean | null,"attempt_id"?: string,"ord"?: number,"question_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_attempt_items_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempt_items_question_code_fkey"
      columns: ["question_code"]
isOneToOne: false
      referencedRelation: "quiz_questions"
      referencedColumns: ["code"]
    }
                  ]
                },"quiz_attempts": {
                  Row: {
                    "deadline": string,"exam_id": string,"id": string,"started_at": string,"submitted_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "deadline": string,"exam_id": string,"id"?: string,"started_at"?: string,"submitted_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "deadline"?: string,"exam_id"?: string,"id"?: string,"started_at"?: string,"submitted_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_attempts_exam_id_fkey"
      columns: ["exam_id"]
isOneToOne: false
      referencedRelation: "quiz_exams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_exams": {
                  Row: {
                    "articles": (number)[],"audience": string,"closes_at": string,"created_at": string,"created_by": string | null,"duration_minutes": number,"id": string,"opens_at": string,"organiser": string,"pass_percent": number,"question_count": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "articles"?: (number)[],"audience"?: string,"closes_at": string,"created_at"?: string,"created_by"?: string | null,"duration_minutes": number,"id"?: string,"opens_at": string,"organiser": string,"pass_percent": number,"question_count": number,"title": string
                  }
                  Update: {
                    "articles"?: (number)[],"audience"?: string,"closes_at"?: string,"created_at"?: string,"created_by"?: string | null,"duration_minutes"?: number,"id"?: string,"opens_at"?: string,"organiser"?: string,"pass_percent"?: number,"question_count"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_exams_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_exams_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_exams_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "quiz_exams_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"quiz_questions": {
                  Row: {
                    "active": boolean,"answer": boolean,"articles": (number)[],"code": string,"explanation": string | null,"text_en": string | null,"text_ro": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"answer": boolean,"articles"?: (number)[],"code": string,"explanation"?: string | null,"text_en"?: string | null,"text_ro": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"answer"?: boolean,"articles"?: (number)[],"code"?: string,"explanation"?: string | null,"text_en"?: string | null,"text_ro"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"region_settings": {
                  Row: {
                    "nominations": boolean,"region": Database["public"]['Enums']["region"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "nominations"?: boolean,"region": Database["public"]['Enums']["region"],"updated_at"?: string
                  }
                  Update: {
                    "nominations"?: boolean,"region"?: Database["public"]['Enums']["region"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"role_changes": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_name": string | null,"at": string,"city": string | null,"id": number,"organiser": string | null,"role": string,"target_id": string | null,"target_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_name"?: string | null,"at"?: string,"city"?: string | null,"id"?: never,"organiser"?: string | null,"role": string,"target_id"?: string | null,"target_name"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_name"?: string | null,"at"?: string,"city"?: string | null,"id"?: never,"organiser"?: string | null,"role"?: string,"target_id"?: string | null,"target_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_changes_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_changes_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_changes_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_changes_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"scoresheets": {
                  Row: {
                    "away_assistant": string | null,"away_coach": string | null,"away_name": string,"created_at": string,"created_by": string | null,"doctor_name": string | null,"doctor_stamp": string | null,"ended_at": string | null,"game_id": string | null,"home_assistant": string | null,"home_coach": string | null,"home_name": string,"id": string,"is_practice": boolean,"official_names": NonNullable<Json>,"period": number,"period_minutes": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "away_assistant"?: string | null,"away_coach"?: string | null,"away_name": string,"created_at"?: string,"created_by"?: string | null,"doctor_name"?: string | null,"doctor_stamp"?: string | null,"ended_at"?: string | null,"game_id"?: string | null,"home_assistant"?: string | null,"home_coach"?: string | null,"home_name": string,"id"?: string,"is_practice"?: boolean,"official_names"?: NonNullable<Json>,"period"?: number,"period_minutes"?: number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "away_assistant"?: string | null,"away_coach"?: string | null,"away_name"?: string,"created_at"?: string,"created_by"?: string | null,"doctor_name"?: string | null,"doctor_stamp"?: string | null,"ended_at"?: string | null,"game_id"?: string | null,"home_assistant"?: string | null,"home_coach"?: string | null,"home_name"?: string,"id"?: string,"is_practice"?: boolean,"official_names"?: NonNullable<Json>,"period"?: number,"period_minutes"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scoresheets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scoresheets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scoresheets_game_id_fkey"
      columns: ["game_id"]
isOneToOne: true
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scoresheets_game_id_fkey"
      columns: ["game_id"]
isOneToOne: true
      referencedRelation: "public_games"
      referencedColumns: ["id"]
    }
                  ]
                },"sheet_events": {
                  Row: {
                    "at": string,"created_by": string | null,"foul": string | null,"free_throws": number | null,"id": string,"kind": string,"minute": number | null,"period": number,"points": number | null,"sheet_id": string,"sheet_player_id": string | null,"side": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"created_by"?: string | null,"foul"?: string | null,"free_throws"?: number | null,"id": string,"kind": string,"minute"?: number | null,"period": number,"points"?: number | null,"sheet_id": string,"sheet_player_id"?: string | null,"side": string,"updated_at"?: string
                  }
                  Update: {
                    "at"?: string,"created_by"?: string | null,"foul"?: string | null,"free_throws"?: number | null,"id"?: string,"kind"?: string,"minute"?: number | null,"period"?: number,"points"?: number | null,"sheet_id"?: string,"sheet_player_id"?: string | null,"side"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sheet_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sheet_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sheet_events_sheet_id_fkey"
      columns: ["sheet_id"]
isOneToOne: false
      referencedRelation: "scoresheets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sheet_events_sheet_player_id_fkey"
      columns: ["sheet_player_id"]
isOneToOne: false
      referencedRelation: "sheet_players"
      referencedColumns: ["id"]
    }
                  ]
                },"sheet_players": {
                  Row: {
                    "created_at": string,"entered_period": number | null,"id": string,"is_captain": boolean,"is_starter": boolean,"jersey_number": string,"name": string,"player_id": string | null,"sheet_id": string,"side": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"entered_period"?: number | null,"id"?: string,"is_captain"?: boolean,"is_starter"?: boolean,"jersey_number": string,"name": string,"player_id"?: string | null,"sheet_id": string,"side": string
                  }
                  Update: {
                    "created_at"?: string,"entered_period"?: number | null,"id"?: string,"is_captain"?: boolean,"is_starter"?: boolean,"jersey_number"?: string,"name"?: string,"player_id"?: string | null,"sheet_id"?: string,"side"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sheet_players_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sheet_players_sheet_id_fkey"
      columns: ["sheet_id"]
isOneToOne: false
      referencedRelation: "scoresheets"
      referencedColumns: ["id"]
    }
                  ]
                },"sheet_signatures": {
                  Row: {
                    "image": string,"name": string,"role": string,"sheet_id": string,"signed_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "image": string,"name": string,"role": string,"sheet_id": string,"signed_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "image"?: string,"name"?: string,"role"?: string,"sheet_id"?: string,"signed_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sheet_signatures_sheet_id_fkey"
      columns: ["sheet_id"]
isOneToOne: false
      referencedRelation: "scoresheets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sheet_signatures_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sheet_signatures_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sponsors": {
                  Row: {
                    "competition_id": string | null,"id": string,"logo_path": string,"name": string,"organiser": string,"position": number,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "competition_id"?: string | null,"id"?: string,"logo_path": string,"name": string,"organiser": string,"position"?: number,"url"?: string | null
                  }
                  Update: {
                    "competition_id"?: string | null,"id"?: string,"logo_path"?: string,"name"?: string,"organiser"?: string,"position"?: number,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sponsors_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sponsors_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "public_competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sponsors_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "sponsors_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"stage_group_teams": {
                  Row: {
                    "group_id": string,"seed": number | null,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"seed"?: number | null,"team_id": string
                  }
                  Update: {
                    "group_id"?: string,"seed"?: number | null,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "stage_group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "stage_group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"stage_groups": {
                  Row: {
                    "id": string,"name": string,"position": number,"stage_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"position"?: number,"stage_id": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"position"?: number,"stage_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_groups_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "competition_stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_groups_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "public_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"team_coaches": {
                  Row: {
                    "team_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "team_id": string,"user_id": string
                  }
                  Update: {
                    "team_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_coaches_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "team_coaches_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "team_coaches_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_coaches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_coaches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"team_fees": {
                  Row: {
                    "amount": number,"category_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"category_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_fees_category_id_fkey"
      columns: ["category_id"]
isOneToOne: true
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_fees_category_id_fkey"
      columns: ["category_id"]
isOneToOne: true
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "team_fees_category_id_fkey"
      columns: ["category_id"]
isOneToOne: true
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    }
                  ]
                },"team_follows": {
                  Row: {
                    "auth": string,"club_ids": (string)[],"created_at": string,"endpoint": string,"last_used_at": string | null,"p256dh": string,"team_ids": (string)[],"updated_at": string,"user_agent": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"club_ids"?: (string)[],"created_at"?: string,"endpoint": string,"last_used_at"?: string | null,"p256dh": string,"team_ids"?: (string)[],"updated_at"?: string,"user_agent"?: string | null
                  }
                  Update: {
                    "auth"?: string,"club_ids"?: (string)[],"created_at"?: string,"endpoint"?: string,"last_used_at"?: string | null,"p256dh"?: string,"team_ids"?: (string)[],"updated_at"?: string,"user_agent"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"team_list_players": {
                  Row: {
                    "is_captain": boolean,"jersey_number": string,"list_id": string,"player_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_captain"?: boolean,"jersey_number": string,"list_id": string,"player_id": string
                  }
                  Update: {
                    "is_captain"?: boolean,"jersey_number"?: string,"list_id"?: string,"player_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_list_players_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "team_lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_list_players_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"team_lists": {
                  Row: {
                    "assistant_coach": string | null,"competition": string | null,"created_at": string,"created_by": string | null,"game_date": string,"game_time": string | null,"head_coach": string | null,"id": string,"opponent": string,"place": string | null,"team_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assistant_coach"?: string | null,"competition"?: string | null,"created_at"?: string,"created_by"?: string | null,"game_date": string,"game_time"?: string | null,"head_coach"?: string | null,"id"?: string,"opponent": string,"place"?: string | null,"team_id": string,"updated_at"?: string
                  }
                  Update: {
                    "assistant_coach"?: string | null,"competition"?: string | null,"created_at"?: string,"created_by"?: string | null,"game_date"?: string,"game_time"?: string | null,"head_coach"?: string | null,"id"?: string,"opponent"?: string,"place"?: string | null,"team_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_lists_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profile_names"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_lists_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_lists_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "team_lists_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "team_lists_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "category_id": string,"club_id": string,"created_at": string,"id": string,"logo_path": string | null,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"club_id": string,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name": string
                  }
                  Update: {
                    "category_id"?: string,"club_id"?: string,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "teams_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    }
                  ]
                },"tournaments": {
                  Row: {
                    "category_id": string,"id": string,"name": string,"number": number,"period": string | null,"season": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"id"?: string,"name": string,"number": number,"period"?: string | null,"season"?: string
                  }
                  Update: {
                    "category_id"?: string,"id"?: string,"name"?: string,"number"?: number,"period"?: string | null,"season"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tournaments_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tournaments_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "tournaments_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    }
                  ]
                }
          }
          Views: {
            "group_overview": {
                  Row: {
                    "category_code": string,"category_id": string,"category_name": string,"category_sort": number,"confirmed_proposal_id": string | null,"games_count": number | null,"games_done": number | null,"group_id": string,"group_name": string,"pending_count": number | null,"region": Database["public"]['Enums']["region"] | null,"sort_order": number,"status": string | null,"tournament_id": string,"tournament_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "groups_confirmed_proposal_fk"
      columns: ["confirmed_proposal_id"]
isOneToOne: false
      referencedRelation: "hosting_proposals"
      referencedColumns: ["id"]
    }
                  ]
                },"group_standings": {
                  Row: {
                    "group_id": string,"lost": number,"played": number,"points": number,"points_against": number,"points_for": number,"team_id": string,"won": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_groups"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_names": {
                  Row: {
                    "city": string | null,"full_name": string,"id": string,"is_referee": boolean,"is_table_official": boolean,"region": Database["public"]['Enums']["region"] | null,"table_skills": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                           "city"?: string | null,"full_name"?: string | null,"id"?: string | null,"is_referee"?: boolean | null,"is_table_official"?: boolean | null,"region"?: Database["public"]['Enums']["region"] | null,"table_skills"?: (string)[] | null
                         }
                        Update: {
                           "city"?: string | null,"full_name"?: string | null,"id"?: string | null,"is_referee"?: boolean | null,"is_table_official"?: boolean | null,"region"?: Database["public"]['Enums']["region"] | null,"table_skills"?: (string)[] | null
                         }
                        Relationships: [
                    
                  ]
                },"public_categories": {
                  Row: {
                    "category_code": string,"category_id": string,"category_name": string,"category_scope": Database["public"]['Enums']["category_scope"],"category_sort": number
                  }
                  ComputedFields: never
                  Insert: {
                           "category_code"?: string | null,"category_id"?: string | null,"category_name"?: string | null,"category_scope"?: Database["public"]['Enums']["category_scope"] | null,"category_sort"?: number | null
                         }
                        Update: {
                           "category_code"?: string | null,"category_id"?: string | null,"category_name"?: string | null,"category_scope"?: Database["public"]['Enums']["category_scope"] | null,"category_sort"?: number | null
                         }
                        Relationships: [
                    
                  ]
                },"public_clubs": {
                  Row: {
                    "about": string | null,"city": string | null,"color_accent": string | null,"color_primary": string | null,"contact_email": string | null,"contact_phone": string | null,"cover_path": string | null,"facebook": string | null,"founded": number | null,"id": string,"instagram": string | null,"logo_path": string | null,"name": string,"page_sections": (string)[],"page_style": string,"page_updated_at": string | null,"recruit_contact": string | null,"recruit_on": boolean,"recruit_text": string | null,"region": Database["public"]['Enums']["region"] | null,"slug": string,"tiktok": string | null,"website": string | null,"youtube": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "about"?: string | null,"city"?: string | null,"color_accent"?: string | null,"color_primary"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"cover_path"?: string | null,"facebook"?: string | null,"founded"?: number | null,"id"?: string | null,"instagram"?: string | null,"logo_path"?: string | null,"name"?: string | null,"page_sections"?: (string)[] | null,"page_style"?: string | null,"page_updated_at"?: string | null,"recruit_contact"?: string | null,"recruit_on"?: boolean | null,"recruit_text"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"slug"?: string | null,"tiktok"?: string | null,"website"?: string | null,"youtube"?: string | null
                         }
                        Update: {
                           "about"?: string | null,"city"?: string | null,"color_accent"?: string | null,"color_primary"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"cover_path"?: string | null,"facebook"?: string | null,"founded"?: number | null,"id"?: string | null,"instagram"?: string | null,"logo_path"?: string | null,"name"?: string | null,"page_sections"?: (string)[] | null,"page_style"?: string | null,"page_updated_at"?: string | null,"recruit_contact"?: string | null,"recruit_on"?: boolean | null,"recruit_text"?: string | null,"region"?: Database["public"]['Enums']["region"] | null,"slug"?: string | null,"tiktok"?: string | null,"website"?: string | null,"youtube"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"public_competitions": {
                  Row: {
                    "about": string | null,"accent": string | null,"banner_path": string | null,"category_id": string,"category_name": string,"id": string,"logo_path": string | null,"name": string,"organiser": string,"organiser_name": string,"organiser_slug": string | null,"season": string,"slug": string,"sort_order": number,"status": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "competitions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competitions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "competitions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "public_categories"
      referencedColumns: ["category_id"]
    },{
      foreignKeyName: "competitions_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "competitions_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"public_games": {
                  Row: {
                    "away_club_id": string | null,"away_label": string | null,"away_name": string | null,"away_score": number | null,"away_team_id": string | null,"category_code": string,"category_name": string,"category_scope": Database["public"]['Enums']["category_scope"],"category_sort": number,"competition": Database["public"]['Enums']["game_competition"],"competition_id": string | null,"competition_name": string | null,"competition_slug": string | null,"group_id": string | null,"group_name": string | null,"gym_address": string | null,"gym_city": string | null,"gym_maps_url": string | null,"gym_name": string | null,"home_club_id": string | null,"home_label": string | null,"home_name": string | null,"home_score": number | null,"home_team_id": string | null,"id": string,"is_done": boolean | null,"label": string | null,"organiser_slug": string | null,"stage_group_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["game_status"],"stream_url": string | null,"tournament_name": string | null,"tournament_number": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "public_competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_away_team_id_fkey"
      columns: ["away_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_groups"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "games_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "games_home_team_id_fkey"
      columns: ["home_team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_stage_group_id_fkey"
      columns: ["stage_group_id"]
isOneToOne: false
      referencedRelation: "public_stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_stage_group_id_fkey"
      columns: ["stage_group_id"]
isOneToOne: false
      referencedRelation: "stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["away_club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["home_club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["away_club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["home_club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["away_club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["home_club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["away_club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["home_club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    }
                  ]
                },"public_group_teams": {
                  Row: {
                    "club_city": string | null,"club_id": string,"club_name": string,"group_id": string,"seed": number | null,"team_id": string,"team_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "group_overview"
      referencedColumns: ["group_id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_groups"
      referencedColumns: ["group_id"]
    }
                  ]
                },"public_groups": {
                  Row: {
                    "category_code": string,"category_name": string,"category_sort": number,"end_date": string | null,"group_id": string,"group_name": string,"gym_address": string | null,"gym_city": string | null,"gym_maps_url": string | null,"gym_name": string | null,"host_name": string | null,"notes": string | null,"region": Database["public"]['Enums']["region"] | null,"sort_order": number,"start_date": string | null,"tournament_name": string,"tournament_number": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"public_organisers": {
                  Row: {
                    "about": string | null,"accent": string | null,"banner_path": string | null,"code": string,"logo_path": string | null,"name": string,"slug": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "about"?: string | null,"accent"?: string | null,"banner_path"?: string | null,"code"?: string | null,"logo_path"?: string | null,"name"?: string | null,"slug"?: string | null,"website"?: string | null
                         }
                        Update: {
                           "about"?: string | null,"accent"?: string | null,"banner_path"?: string | null,"code"?: string | null,"logo_path"?: string | null,"name"?: string | null,"slug"?: string | null,"website"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"public_sponsors": {
                  Row: {
                    "competition_id": string | null,"id": string,"logo_path": string,"name": string,"organiser": string,"position": number,"url": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "sponsors_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sponsors_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "public_competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sponsors_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "organisers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "sponsors_organiser_fkey"
      columns: ["organiser"]
isOneToOne: false
      referencedRelation: "public_organisers"
      referencedColumns: ["code"]
    }
                  ]
                },"public_stage_group_teams": {
                  Row: {
                    "club_id": string,"club_logo": string | null,"club_name": string,"group_id": string,"seed": number | null,"team_id": string,"team_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "stage_group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "public_stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_group_teams_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "stage_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "stage_group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["team_id"]
    },{
      foreignKeyName: "stage_group_teams_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_clubs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_group_teams"
      referencedColumns: ["club_id"]
    },{
      foreignKeyName: "teams_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "public_teams"
      referencedColumns: ["club_id"]
    }
                  ]
                },"public_stage_groups": {
                  Row: {
                    "competition_id": string,"id": string,"name": string,"position": number,"stage_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "public_competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_groups_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "competition_stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_groups_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "public_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"public_stages": {
                  Row: {
                    "competition_id": string,"id": string,"kind": string,"legs": number,"name": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                           "competition_id"?: string | null,"id"?: string | null,"kind"?: string | null,"legs"?: number | null,"name"?: string | null,"position"?: number | null
                         }
                        Update: {
                           "competition_id"?: string | null,"id"?: string | null,"kind"?: string | null,"legs"?: number | null,"name"?: string | null,"position"?: number | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "competitions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competition_stages_competition_id_fkey"
      columns: ["competition_id"]
isOneToOne: false
      referencedRelation: "public_competitions"
      referencedColumns: ["id"]
    }
                  ]
                },"public_teams": {
                  Row: {
                    "category_code": string,"category_name": string,"category_scope": Database["public"]['Enums']["category_scope"],"category_sort": number,"club_city": string | null,"club_id": string,"club_logo": string | null,"club_name": string,"team_id": string,"team_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "_auto_confirm_if_active":
{ Args: { "p_proposal_id": string }; Returns: undefined
                           },
"_try_auto_confirm":
{ Args: { "p_proposal_id": string }; Returns: undefined
                           },
"accept_terms":
{ Args: { "p_version": string }; Returns: undefined
                           },
"admin_assign_organizer":
{ Args: { "p_end_date"?: string,"p_group_id": string,"p_gym_id": string,"p_notes"?: string,"p_start_date": string,"p_team_id": string }; Returns: string
                           },
"admin_confirm_proposal":
{ Args: { "p_proposal_id": string }; Returns: undefined
                           },
"admin_unconfirm_group":
{ Args: { "p_group_id": string }; Returns: undefined
                           },
"admin_update_tournament":
{ Args: { "p_end_date"?: string,"p_group_id": string,"p_gym_id": string,"p_move_games"?: boolean,"p_notes"?: string,"p_start_date": string }; Returns: undefined
                           },
"app_conditions_text":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"auto_confirm_active":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_act_for_team":
{ Args: { "p_team_id": string }; Returns: boolean
                           },
"can_admin_organiser":
{ Args: { "p_organiser": string }; Returns: boolean
                           },
"can_admin_region":
{ Args: { "p_region": Database["public"]['Enums']["region"] }; Returns: boolean
                           },
"can_edit_news":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_edit_roster":
{ Args: { "p_game_id": string,"p_team_id": string }; Returns: boolean
                           },
"can_edit_team_list":
{ Args: { "p_team_id": string }; Returns: boolean
                           },
"can_keep_sheet":
{ Args: { "p_sheet_id": string }; Returns: boolean
                           },
"can_manage_club_players":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"can_manage_game_row":
{ Args: { "p_away": string,"p_competition": Database["public"]['Enums']["game_competition"],"p_group_id": string,"p_home": string,"p_region": Database["public"]['Enums']["region"] }; Returns: boolean
                           },
"can_manage_group_games":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"can_manage_organiser":
{ Args: { "p_organiser": string }; Returns: boolean
                           },
"can_manage_quiz":
{ Args: { "p_organiser": string }; Returns: boolean
                           },
"can_manage_users":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_nominate_any":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_nominate_position":
{ Args: { "p_game_id": string,"p_position": Database["public"]['Enums']["official_position"] }; Returns: boolean
                           },
"can_nominate_region":
{ Args: { "p_region": Database["public"]['Enums']["region"] }; Returns: boolean
                           },
"can_run_arena":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"can_stream_game":
{ Args: { "p_game_id": string }; Returns: boolean
                           },
"can_view_coach_documents":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"can_view_game":
{ Args: { "p_game_id": string }; Returns: boolean
                           },
"can_view_game_row":
{ Args: { "p_away": string,"p_competition": Database["public"]['Enums']["game_competition"],"p_group_id": string,"p_home": string,"p_region": Database["public"]['Enums']["region"] }; Returns: boolean
                           },
"can_view_group":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"can_view_player_licence":
{ Args: { "p_player_id": string }; Returns: boolean
                           },
"can_view_profile":
{ Args: { "p_target": string }; Returns: boolean
                           },
"can_view_regional_category":
{ Args: { "p_category_id": string }; Returns: boolean
                           },
"can_view_sheet":
{ Args: { "p_sheet_id": string }; Returns: boolean
                           },
"canonical_city":
{ Args: { "p": string }; Returns: string
                           },
"city_key":
{ Args: { "p": string }; Returns: string
                           },
"club_slug_base":
{ Args: { "p": string }; Returns: string
                           },
"confirm_club_data":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"create_practice_sheet":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"create_proposal":
{ Args: { "p_conditions_accepted"?: boolean,"p_end_date"?: string,"p_group_id": string,"p_gym_id": string,"p_notes"?: string,"p_start_date": string,"p_team_id": string }; Returns: string
                           },
"drop_official_signatures":
{ Args: { "p_sheet_id": string }; Returns: undefined
                           },
"end_scoresheet":
{ Args: { "p_sheet_id": string }; Returns: undefined
                           },
"game_officials_region":
{ Args: { "p_game_id": string }; Returns: Database["public"]['Enums']["region"]
                           },
"game_region":
{ Args: { "p_game_id": string }; Returns: Database["public"]['Enums']["region"]
                           },
"game_region_of":
{ Args: { "p_competition": Database["public"]['Enums']["game_competition"],"p_group_id": string,"p_region": Database["public"]['Enums']["region"] }; Returns: Database["public"]['Enums']["region"]
                           },
"game_without_nominations":
{ Args: { "p_game_id": string }; Returns: boolean
                           },
"games_officials_regions":
{ Args: { "p_ids": (string)[] }; Returns: {
              "game_id": string,"region": Database["public"]['Enums']["region"]
            }[]
                           },
"grant_organiser_role":
{ Args: { "p_city"?: string,"p_organiser": string,"p_role": Database["public"]['Enums']["organiser_role"],"p_user": string }; Returns: string
                           },
"group_host_team":
{ Args: { "p_group_id": string }; Returns: string
                           },
"group_region":
{ Args: { "p_group_id": string }; Returns: Database["public"]['Enums']["region"]
                           },
"has_organiser_role":
{ Args: { "p_organiser": string,"p_roles": (Database["public"]['Enums']["organiser_role"])[] }; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_club_manager":
{ Args: { "p_club_id": string }; Returns: boolean
                           },
"is_game_official":
{ Args: { "p_game_id": string }; Returns: boolean
                           },
"is_master_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_my_team":
{ Args: { "p_team_id": string }; Returns: boolean
                           },
"is_national_category":
{ Args: { "p_category_id": string }; Returns: boolean
                           },
"is_official":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_quiz_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"merge_clubs":
{ Args: { "p_from": string,"p_into": string }; Returns: undefined
                           },
"my_club_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_region":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["region"]
                           },
"my_team_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"news_tag_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "n": number,"tag": string
            }[]
                           },
"official_set_result":
{ Args: { "p_away_score": number,"p_game_id": string,"p_home_score": number,"p_status": Database["public"]['Enums']["game_status"] }; Returns: undefined
                           },
"open_scoresheet":
{ Args: { "p_game_id": string,"p_period_minutes"?: number }; Returns: string
                           },
"owner_stats":
{ Args: { "p_since": string }; Returns: Json
                           },
"placeholder_ref":
{ Args: { "p_label": string }; Returns: string
                           },
"placeholder_source":
{ Args: { "p_group": string,"p_ref": string }; Returns: string
                           },
"placeholder_team":
{ Args: { "p_group": string,"p_label": string }; Returns: string
                           },
"profile_region":
{ Args: { "p_user_id": string }; Returns: Database["public"]['Enums']["region"]
                           },
"public_game_live":
{ Args: { "p_game_id": string }; Returns: Json
                           },
"public_live_games":
{ Args: Record<PropertyKey, never>; Returns: {
              "away_fouls": number,"away_points": number,"game_id": string,"home_fouls": number,"home_points": number,"last_event_at": string,"period": number,"quarters": Json,"sheet_status": string
            }[]
                           },
"public_sheet_of":
{ Args: { "p_game_id": string }; Returns: string
                           },
"public_sheet_short_name":
{ Args: { "p_sheet_player_id": string }; Returns: string
                           },
"quick_new_player":
{ Args: { "p_first": string,"p_jersey": string,"p_last": string,"p_team_id": string }; Returns: string
                           },
"quiz_answer":
{ Args: { "p_answer": boolean,"p_attempt": string,"p_ord": number }; Returns: undefined
                           },
"quiz_article_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "article": number,"questions": number
            }[]
                           },
"quiz_attempt":
{ Args: { "p_attempt": string }; Returns: Json
                           },
"quiz_check":
{ Args: { "p_code": string }; Returns: {
              "answer": boolean,"explanation": string
            }[]
                           },
"quiz_eligible":
{ Args: { "p_audience": string,"p_organiser": string }; Returns: boolean
                           },
"quiz_exam_results":
{ Args: { "p_exam": string }; Returns: {
              "attempt_id": string,"city": string,"correct": number,"finished": boolean,"full_name": string,"started_at": string,"total": number,"user_id": string
            }[]
                           },
"quiz_in_exam":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"quiz_my_exams":
{ Args: Record<PropertyKey, never>; Returns: {
              "articles": (number)[],"attempt_id": string,"closes_at": string,"correct": number,"deadline": string,"duration_minutes": number,"finished": boolean,"id": string,"opens_at": string,"organiser": string,"pass_percent": number,"question_count": number,"title": string,"total": number
            }[]
                           },
"quiz_practice":
{ Args: { "p_articles"?: (number)[],"p_count": number }; Returns: {
              "articles": (number)[],"code": string,"text_en": string,"text_ro": string
            }[]
                           },
"quiz_start":
{ Args: { "p_exam": string }; Returns: string
                           },
"quiz_submit":
{ Args: { "p_attempt": string }; Returns: undefined
                           },
"region_uses_nominations":
{ Args: { "p_region": Database["public"]['Enums']["region"] }; Returns: boolean
                           },
"respond_to_nomination":
{ Args: { "p_nomination_id": string,"p_reason"?: string,"p_response": Database["public"]['Enums']["nomination_status"] }; Returns: undefined
                           },
"respond_to_proposal":
{ Args: { "p_proposal_id": string,"p_reason"?: string,"p_response": Database["public"]['Enums']["response_kind"],"p_team_id": string }; Returns: undefined
                           },
"revoke_organiser_role":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revoke_player_consent":
{ Args: { "p_id": string }; Returns: undefined
                           },
"roster_fingerprint":
{ Args: { "p_game_id": string,"p_team_id": string }; Returns: string
                           },
"roster_quick_add":
{ Args: { "p_first": string,"p_game_id": string,"p_jersey": string,"p_last": string,"p_team_id": string }; Returns: string
                           },
"roster_signed":
{ Args: { "p_game_id": string,"p_team_id": string }; Returns: boolean
                           },
"save_game_roster":
{ Args: { "p_assistant_coach": string,"p_game_id": string,"p_head_coach": string,"p_players": Json,"p_team_id": string }; Returns: undefined
                           },
"save_team_list_players":
{ Args: { "p_list_id": string,"p_players": Json }; Returns: undefined
                           },
"semifinal_of":
{ Args: { "p_game_id": string }; Returns: string
                           },
"set_game_scoresheet":
{ Args: { "p_game_id": string,"p_scoresheet"?: string }; Returns: undefined
                           },
"set_game_stream":
{ Args: { "p_game_id": string,"p_url": string }; Returns: undefined
                           },
"set_sheet_doctor":
{ Args: { "p_name": string,"p_sheet_id": string }; Returns: undefined
                           },
"set_sheet_doctor_stamp":
{ Args: { "p_sheet_id": string,"p_stamp": string }; Returns: undefined
                           },
"set_sheet_official_name":
{ Args: { "p_name": string,"p_role": string,"p_sheet_id": string }; Returns: undefined
                           },
"sheet_is_active":
{ Args: { "p_sheet_id": string }; Returns: boolean
                           },
"sheet_quick_add":
{ Args: { "p_first": string,"p_jersey": string,"p_last": string,"p_sheet_id": string,"p_side": string }; Returns: string
                           },
"sheet_sign_roles":
{ Args: { "p_sheet_id": string }; Returns: (string)[]
                           },
"sheet_typed_officials":
{ Args: { "p_sheet_id": string }; Returns: boolean
                           },
"sign_game_roster":
{ Args: { "p_game_id": string,"p_image": string,"p_team_id": string }; Returns: undefined
                           },
"sign_sheet":
{ Args: { "p_image": string,"p_role": string,"p_sheet_id": string }; Returns: undefined
                           },
"stage_group_organiser":
{ Args: { "p_group": string }; Returns: string
                           },
"unique_club_slug":
{ Args: { "p_id": string,"p_name": string }; Returns: string
                           },
"unsign_sheet":
{ Args: { "p_role": string,"p_sheet_id": string }; Returns: undefined
                           },
"update_proposal":
{ Args: { "p_end_date"?: string,"p_gym_id": string,"p_notes"?: string,"p_proposal_id": string,"p_start_date": string }; Returns: undefined
                           },
"withdraw_proposal":
{ Args: { "p_proposal_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "category_scope": "regional"|"national"|"custom","game_competition": "regional"|"national"|"friendly"|"international"|"custom","game_status": "scheduled"|"played"|"forfeit_home"|"forfeit_away","nomination_status": "pending"|"accepted"|"rejected","official_position": "referee_1"|"referee_2"|"referee_3"|"scorer"|"assistant_scorer"|"timekeeper"|"shot_clock"|"statistician_1"|"statistician_2"|"statistician_3","organiser_role": "organiser_admin"|"competition_manager"|"nominations_referees"|"nominations_table"|"news_editor"|"stream_editor","proposal_status": "pending"|"confirmed"|"withdrawn"|"not_selected","region": "SR5"|"SR6","response_kind": "accept"|"reject","user_role": "master_admin"|"user"|"regional_admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "category_scope": ["regional", "national", "custom"],"game_competition": ["regional", "national", "friendly", "international", "custom"],"game_status": ["scheduled", "played", "forfeit_home", "forfeit_away"],"nomination_status": ["pending", "accepted", "rejected"],"official_position": ["referee_1", "referee_2", "referee_3", "scorer", "assistant_scorer", "timekeeper", "shot_clock", "statistician_1", "statistician_2", "statistician_3"],"organiser_role": ["organiser_admin", "competition_manager", "nominations_referees", "nominations_table", "news_editor", "stream_editor"],"proposal_status": ["pending", "confirmed", "withdrawn", "not_selected"],"region": ["SR5", "SR6"],"response_kind": ["accept", "reject"],"user_role": ["master_admin", "user", "regional_admin"]
          }
        }
} as const
