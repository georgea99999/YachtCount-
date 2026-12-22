export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      attachments: {
        Row: {
          created_at: string
          file_name: string
          id: string
          mime_type: string
          parent_id: string
          parent_type: string
          path: string
          uploaded_by: string | null
          uploaded_by_username: string | null
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string
          parent_id: string
          parent_type: string
          path: string
          uploaded_by?: string | null
          uploaded_by_username?: string | null
          vessel_id?: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          parent_id?: string
          parent_type?: string
          path?: string
          uploaded_by?: string | null
          uploaded_by_username?: string | null
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attachments_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_boxes: {
        Row: {
          created_at: string
          id: string
          locker_id: string | null
          name: string
          sort_order: number
          store_id: string | null
          user_id: string | null
          vessel_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          locker_id?: string | null
          name: string
          sort_order?: number
          store_id?: string | null
          user_id?: string | null
          vessel_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          locker_id?: string | null
          name?: string
          sort_order?: number
          store_id?: string | null
          user_id?: string | null
          vessel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_boxes_locker_id_fkey"
            columns: ["locker_id"]
            isOneToOne: false
            referencedRelation: "inventory_lockers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_boxes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "inventory_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_boxes_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      damage_reports: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_username: string | null
          id: string
          location: string
          notes: string
          photo_paths: string[]
          report: string
          resolved: boolean
          title: string
          urgency: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_username?: string | null
          id?: string
          location?: string
          notes?: string
          photo_paths?: string[]
          report?: string
          resolved?: boolean
          title: string
          urgency?: string
          vessel_id?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_username?: string | null
          id?: string
          location?: string
          notes?: string
          photo_paths?: string[]
          report?: string
          resolved?: boolean
          title?: string
          urgency?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "damage_reports_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      deck_orders: {
        Row: {
          added_at: string
          added_by: string | null
          added_by_username: string | null
          colour: string
          id: number
          link: string
          product_name: string
          quantity: string
          size: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          added_by_username?: string | null
          colour?: string
          id?: number
          link?: string
          product_name: string
          quantity?: string
          size?: string
          vessel_id?: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          added_by_username?: string | null
          colour?: string
          id?: number
          link?: string
          product_name?: string
          quantity?: string
          size?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deck_orders_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_lockers: {
        Row: {
          id: string
          name: string
          sort_order: number
          store_id: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          sort_order?: number
          store_id: string
          vessel_id?: string
        }
        Update: {
          id?: string
          name?: string
          sort_order?: number
          store_id?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_lockers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "inventory_stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_lockers_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_stores: {
        Row: {
          id: string
          name: string
          sort_order: number
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          sort_order?: number
          vessel_id?: string
        }
        Update: {
          id?: string
          name?: string
          sort_order?: number
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stores_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_clears: {
        Row: {
          cleared_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cleared_at: string
          user_id: string
        }
        Update: {
          cleared_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          id: string
          username: string
        }
        Update: {
          id?: string
          username?: string
        }
        Relationships: []
      }
      stock_items: {
        Row: {
          box: string
          brand: string | null
          created_at: string
          id: string
          min_quantity: number | null
          name: string
          quantity: number
          size: string | null
          sort_order: number
          updated_at: string
          user_id: string | null
          vessel_id: string | null
        }
        ComputedFields: never
        Insert: {
          box: string
          brand?: string | null
          created_at?: string
          id?: string
          min_quantity?: number | null
          name: string
          quantity?: number
          size?: string | null
          sort_order?: number
          updated_at?: string
          user_id?: string | null
          vessel_id?: string | null
        }
        Update: {
          box?: string
          brand?: string | null
          created_at?: string
          id?: string
          min_quantity?: number | null
          name?: string
          quantity?: number
          size?: string | null
          sort_order?: number
          updated_at?: string
          user_id?: string | null
          vessel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_takes: {
        Row: {
          completed_boxes: string[]
          counted_by: string | null
          counted_by_username: string | null
          finished_at: string
          id: string
          lines: NonNullable<Json>
          started_at: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          completed_boxes?: string[]
          counted_by?: string | null
          counted_by_username?: string | null
          finished_at?: string
          id?: string
          lines?: NonNullable<Json>
          started_at?: string
          vessel_id?: string
        }
        Update: {
          completed_boxes?: string[]
          counted_by?: string | null
          counted_by_username?: string | null
          finished_at?: string
          id?: string
          lines?: NonNullable<Json>
          started_at?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_takes_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignees: string[]
          checklist: NonNullable<Json>
          completed: boolean
          completed_at: string | null
          completed_by: string | null
          completed_by_username: string | null
          created_at: string
          created_by: string | null
          created_by_username: string | null
          deleted_at: string | null
          due_date: string | null
          id: number
          notes: string | null
          starred: boolean
          status: string
          text: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          assignees?: string[]
          checklist?: NonNullable<Json>
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          completed_by_username?: string | null
          created_at?: string
          created_by?: string | null
          created_by_username?: string | null
          deleted_at?: string | null
          due_date?: string | null
          id?: number
          notes?: string | null
          starred?: boolean
          status?: string
          text: string
          vessel_id?: string
        }
        Update: {
          assignees?: string[]
          checklist?: NonNullable<Json>
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          completed_by_username?: string | null
          created_at?: string
          created_by?: string | null
          created_by_username?: string | null
          deleted_at?: string | null
          due_date?: string | null
          id?: number
          notes?: string | null
          starred?: boolean
          status?: string
          text?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_history: {
        Row: {
          actor_username: string | null
          box: string
          id: string
          item_name: string
          quantity: number
          recorded_at: string
          user_id: string | null
          vessel_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_username?: string | null
          box: string
          id?: string
          item_name: string
          quantity: number
          recorded_at?: string
          user_id?: string | null
          vessel_id?: string | null
        }
        Update: {
          actor_username?: string | null
          box?: string
          id?: string
          item_name?: string
          quantity?: number
          recorded_at?: string
          user_id?: string | null
          vessel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usage_history_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          role?: string
          user_id: string
          vessel_id: string
        }
        Update: {
          role?: string
          user_id?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      vessel_credentials: {
        Row: {
          password_hash: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          password_hash: string
          vessel_id: string
        }
        Update: {
          password_hash?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vessel_credentials_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: true
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      vessel_members: {
        Row: {
          active: boolean
          created_at: string
          user_id: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          user_id: string
          vessel_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          user_id?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vessel_members_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      vessel_notifications: {
        Row: {
          actor_username: string | null
          created_at: string
          deleted_item: Json | null
          id: string
          item_name: string
          message: string
          resolved_at: string | null
          type: string
          vessel_id: string
        }
        ComputedFields: never
        Insert: {
          actor_username?: string | null
          created_at?: string
          deleted_item?: Json | null
          id?: string
          item_name: string
          message: string
          resolved_at?: string | null
          type: string
          vessel_id: string
        }
        Update: {
          actor_username?: string | null
          created_at?: string
          deleted_item?: Json | null
          id?: string
          item_name?: string
          message?: string
          resolved_at?: string | null
          type?: string
          vessel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vessel_notifications_vessel_id_fkey"
            columns: ["vessel_id"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      vessels: {
        Row: {
          active: boolean
          created_at: string
          deactivated_at: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          deactivated_at?: string | null
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          deactivated_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_stock: {
        Args: { absolute_quantity?: number; delta?: number; item_id: string }
        Returns: number
      }
      crew_access_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      current_vessel: { Args: Record<PropertyKey, never>; Returns: string }
      delete_empty_box: { Args: { box_name: string }; Returns: boolean }
      delete_inventory_location: {
        Args: { location_id: string; location_type: string }
        Returns: boolean
      }
      delete_vessel_data: { Args: { vid: string }; Returns: boolean }
      locker_count_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          box: string
          counted_by_username: string
          finished_at: string
        }[]
      }
      public_locker_inventory: {
        Args: { p_locker_id: string; p_store_id: string }
        Returns: Json
      }
      rename_inventory_box: {
        Args: { new_name: string; old_name: string }
        Returns: undefined
      }
      reorder_inventory_location: {
        Args: { p_id: string; p_position: number; p_type: string }
        Returns: boolean
      }
      reset_vessel_password: {
        Args: { new_password: string; vid: string }
        Returns: undefined
      }
      save_inventory_location_order: {
        Args: { p_id: string; p_order: string[]; p_type: string }
        Returns: boolean
      }
      setup_vessel: {
        Args: {
          crew_username: string
          owner_id: string
          vessel_name: string
          vessel_password: string
        }
        Returns: string
      }
      verify_vessel_password: {
        Args: { candidate: string; vid: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
