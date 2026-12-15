
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_private": {
                  Row: {
                    "age_checked_at": string | null,"age_method": string | null,"age_status": string,"country": string | null,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_checked_at"?: string | null,"age_method"?: string | null,"age_status"?: string,"country"?: string | null,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "age_checked_at"?: string | null,"age_method"?: string | null,"age_status"?: string,"country"?: string | null,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"app_settings": {
                  Row: {
                    "id": number,"require_screening": boolean,"signups_open": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"require_screening"?: boolean,"signups_open"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "id"?: number,"require_screening"?: boolean,"signups_open"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"note": string,"target_id": string | null,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"note"?: string,"target_id"?: string | null,"target_type": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"note"?: string,"target_id"?: string | null,"target_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"hidden_by_owner": boolean,"id": string,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"hidden_by_owner"?: boolean,"id"?: string,"post_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"hidden_by_owner"?: boolean,"id"?: string,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"feed_prefs": {
                  Row: {
                    "genres": (string)[],"tab": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "genres"?: (string)[],"tab"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "genres"?: (string)[],"tab"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feed_prefs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"followee_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"followee_id": string,"follower_id": string
                  }
                  Update: {
                    "created_at"?: string,"followee_id"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_followee_id_fkey"
      columns: ["followee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"expires_at": string | null,"max_uses": number,"note": string,"uses": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"max_uses"?: number,"note"?: string,"uses"?: number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"max_uses"?: number,"note"?: string,"uses"?: number
                  }
                  Relationships: [
                    
                  ]
                },"likes": {
                  Row: {
                    "created_at": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "likes_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"monograph_notes": {
                  Row: {
                    "author_id": string,"foreword": string,"series_key": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"foreword"?: string,"series_key": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"foreword"?: string,"series_key"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "monograph_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"body": string,"comment_id": string | null,"created_at": string,"id": string,"post_id": string | null,"read_at": string | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"body"?: string,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"post_id"?: string | null,"read_at"?: string | null,"type": string,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"body"?: string,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"post_id"?: string | null,"read_at"?: string | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"photos": {
                  Row: {
                    "author_id": string,"blurhash": string | null,"camera": NonNullable<Json>,"created_at": string,"credentials": Json | null,"display_path": string,"height": number,"id": string,"large_height": number,"large_path": string,"large_width": number,"mono": boolean,"position": number,"post_id": string,"raw_hash": string | null,"raw_score": number | null,"thumb_path": string | null,"verification": string,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"blurhash"?: string | null,"camera"?: NonNullable<Json>,"created_at"?: string,"credentials"?: Json | null,"display_path": string,"height": number,"id"?: string,"large_height": number,"large_path": string,"large_width": number,"mono"?: boolean,"position": number,"post_id": string,"raw_hash"?: string | null,"raw_score"?: number | null,"thumb_path"?: string | null,"verification"?: string,"width": number
                  }
                  Update: {
                    "author_id"?: string,"blurhash"?: string | null,"camera"?: NonNullable<Json>,"created_at"?: string,"credentials"?: Json | null,"display_path"?: string,"height"?: number,"id"?: string,"large_height"?: number,"large_path"?: string,"large_width"?: number,"mono"?: boolean,"position"?: number,"post_id"?: string,"raw_hash"?: string | null,"raw_score"?: number | null,"thumb_path"?: string | null,"verification"?: string,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "photos_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "photos_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"picks": {
                  Row: {
                    "picked_at": string,"picked_by": string | null,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "picked_at"?: string,"picked_by"?: string | null,"post_id": string
                  }
                  Update: {
                    "picked_at"?: string,"picked_by"?: string | null,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "picks_picked_by_fkey"
      columns: ["picked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "picks_post_id_fkey"
      columns: ["post_id"]
isOneToOne: true
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "ai_label": string,"ai_reason": string,"author_id": string,"caption": string,"capture_type": string,"comment_count": number,"created_at": string,"genre": string | null,"id": string,"lighting": string,"like_count": number,"location": string,"photo_count": number,"series": string,"series_key": string | null,"status": string,"tags": (string)[],"updated_at": string,"white_border": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_label"?: string,"ai_reason"?: string,"author_id": string,"caption"?: string,"capture_type"?: string,"comment_count"?: number,"created_at"?: string,"genre"?: string | null,"id"?: string,"lighting"?: string,"like_count"?: number,"location"?: string,"photo_count"?: number,"series"?: string,"series_key"?: never,"status"?: string,"tags"?: (string)[],"updated_at"?: string,"white_border"?: boolean
                  }
                  Update: {
                    "ai_label"?: string,"ai_reason"?: string,"author_id"?: string,"caption"?: string,"capture_type"?: string,"comment_count"?: number,"created_at"?: string,"genre"?: string | null,"id"?: string,"lighting"?: string,"like_count"?: number,"location"?: string,"photo_count"?: number,"series"?: string,"series_key"?: never,"status"?: string,"tags"?: (string)[],"updated_at"?: string,"white_border"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string,"commissions": boolean,"contact_email": string,"created_at": string,"genres": (string)[],"handle": string,"id": string,"location": string,"name": string,"public_page": boolean,"suspended_at": string | null,"updated_at": string,"website": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string,"commissions"?: boolean,"contact_email"?: string,"created_at"?: string,"genres"?: (string)[],"handle": string,"id": string,"location"?: string,"name": string,"public_page"?: boolean,"suspended_at"?: string | null,"updated_at"?: string,"website"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string,"commissions"?: boolean,"contact_email"?: string,"created_at"?: string,"genres"?: (string)[],"handle"?: string,"id"?: string,"location"?: string,"name"?: string,"public_page"?: boolean,"suspended_at"?: string | null,"updated_at"?: string,"website"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_tokens": {
                  Row: {
                    "created_at": string,"last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "action": string,"created_at": string,"details": string,"id": string,"reason": string,"reporter_id": string,"resolved_at": string | null,"resolved_by": string | null,"status": string,"target_id": string,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action"?: string,"created_at"?: string,"details"?: string,"id"?: string,"reason": string,"reporter_id": string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"target_id": string,"target_type": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"details"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"target_id"?: string,"target_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saves": {
                  Row: {
                    "created_at": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saves_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saves_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "granted_at": string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "age_ok":
{ Args: { "uid": string }; Returns: boolean
                           },
"blocked":
{ Args: { "a": string,"b": string }; Returns: boolean
                           },
"founders":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"has_role":
{ Args: { "r": Database["public"]['Enums']["app_role"],"uid": string }; Returns: boolean
                           },
"hide_comment":
{ Args: { "p_comment": string }; Returns: undefined
                           },
"is_founder":
{ Args: { "uid": string }; Returns: boolean
                           },
"is_member":
{ Args: { "uid": string }; Returns: boolean
                           },
"is_service":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: { "uid": string }; Returns: boolean
                           },
"join_lightstack":
{ Args: { "p_code"?: string,"p_handle": string,"p_name": string }; Returns: undefined
                           },
"liked_by":
{ Args: { "p_posts": (string)[] }; Returns: {
              "avatar_path": string,"handle": string,"name": string,"post_id": string,"user_id": string
            }[]
                           },
"moderate_post":
{ Args: { "p_note"?: string,"p_post": string,"p_status": string }; Returns: undefined
                           },
"monographs":
{ Args: { "p_author"?: string }; Returns: {
              "author_id": string,"cover_height": number,"cover_path": string,"cover_thumb": string,"cover_width": number,"first_at": string,"first_post": string,"foreword": string,"last_at": string,"photo_count": number,"post_count": number,"series_key": string,"title": string
            }[]
                           },
"post_tags":
{ Args: { "caption": string }; Returns: (string)[]
                           },
"publish_post":
{ Args: { "p_post": string }; Returns: string
                           },
"save_count":
{ Args: { "p_post": string }; Returns: number
                           },
"search_posts":
{ Args: { "p_before"?: string,"p_filter"?: string,"p_limit"?: number,"p_query"?: string }; Returns: {
              "ai_label": string,
"ai_reason": string,
"author_id": string,
"caption": string,
"capture_type": string,
"comment_count": number,
"created_at": string,
"genre": string | null,
"id": string,
"lighting": string,
"like_count": number,
"location": string,
"photo_count": number,
"series": string,
"series_key": string | null,
"status": string,
"tags": (string)[],
"updated_at": string,
"white_border": boolean
            }[]
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: false
        isSetofReturn: true
      } },
"set_suspended":
{ Args: { "p_note"?: string,"p_on": boolean,"p_user": string }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "founder"|"admin"|"moderator"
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
  "public": {
          Enums: {
            "app_role": ["founder", "admin", "moderator"]
          }
        }
} as const
