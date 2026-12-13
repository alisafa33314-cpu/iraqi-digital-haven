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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      blocked_entities: {
        Row: {
          created_at: string
          id: string
          reason: string | null
          type: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string | null
          type: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string | null
          type?: string
          value?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          image_url: string | null
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          image_url?: string | null
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          image_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_coupons: {
        Row: {
          created_at: string
          discount_code_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_code_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discount_code_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_coupons_discount_code_id_fkey"
            columns: ["discount_code_id"]
            isOneToOne: false
            referencedRelation: "discount_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_codes: {
        Row: {
          applies_to_all: boolean
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_uses: number | null
          product_ids: string[]
          used_count: number
        }
        ComputedFields: never
        Insert: {
          applies_to_all?: boolean
          code: string
          created_at?: string
          discount_type: string
          discount_value: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          product_ids?: string[]
          used_count?: number
        }
        Update: {
          applies_to_all?: boolean
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          product_ids?: string[]
          used_count?: number
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      internal_keys: {
        Row: {
          created_at: string
          name: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          value: string
        }
        Update: {
          created_at?: string
          name?: string
          value?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          image_url: string | null
          recipients_count: number
          sent_at: string | null
          status: string
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          image_url?: string | null
          recipients_count?: number
          sent_at?: string | null
          status?: string
          title: string
          url?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          image_url?: string | null
          recipients_count?: number
          sent_at?: string | null
          status?: string
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          account_details: string | null
          checkout_finalized: boolean
          created_at: string
          customer_email: string | null
          customer_ip: string | null
          customer_name: string
          customer_notes: string | null
          customer_phone: string
          delivered_accounts: NonNullable<Json>
          delivery_info: string | null
          discount_amount: number
          discount_code: string | null
          guest_token_hash: string | null
          id: string
          payment_method_name: string | null
          payment_proof_url: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["order_status"]
          subscription_image_url: string | null
          subscription_image_urls: string[]
          subscription_info: string | null
          total: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_details?: string | null
          checkout_finalized?: boolean
          created_at?: string
          customer_email?: string | null
          customer_ip?: string | null
          customer_name: string
          customer_notes?: string | null
          customer_phone: string
          delivered_accounts?: NonNullable<Json>
          delivery_info?: string | null
          discount_amount?: number
          discount_code?: string | null
          guest_token_hash?: string | null
          id?: string
          payment_method_name?: string | null
          payment_proof_url?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subscription_image_url?: string | null
          subscription_image_urls?: string[]
          subscription_info?: string | null
          total: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          account_details?: string | null
          checkout_finalized?: boolean
          created_at?: string
          customer_email?: string | null
          customer_ip?: string | null
          customer_name?: string
          customer_notes?: string | null
          customer_phone?: string
          delivered_accounts?: NonNullable<Json>
          delivery_info?: string | null
          discount_amount?: number
          discount_code?: string | null
          guest_token_hash?: string | null
          id?: string
          payment_method_name?: string | null
          payment_proof_url?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subscription_image_url?: string | null
          subscription_image_urls?: string[]
          subscription_info?: string | null
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      page_events: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          name: string
          path: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          name: string
          path?: string | null
          session_id: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          name?: string
          path?: string | null
          session_id?: string
        }
        Relationships: []
      }
      page_views: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          device: string | null
          duration_ms: number
          id: string
          ip_hash: string | null
          last_ping_at: string
          path: string
          referrer: string | null
          session_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          device?: string | null
          duration_ms?: number
          id?: string
          ip_hash?: string | null
          last_ping_at?: string
          path: string
          referrer?: string | null
          session_id: string
          user_agent?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          device?: string | null
          duration_ms?: number
          id?: string
          ip_hash?: string | null
          last_ping_at?: string
          path?: string
          referrer?: string | null
          session_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          account_number: string
          barcode_url: string | null
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          note: string | null
          sort_order: number
          tax: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_number: string
          barcode_url?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          note?: string | null
          sort_order?: number
          tax?: number
          updated_at?: string
        }
        Update: {
          account_number?: string
          barcode_url?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          note?: string | null
          sort_order?: number
          tax?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_stock: {
        Row: {
          account_details: string
          created_at: string
          email: string | null
          id: string
          is_used: boolean
          order_id: string | null
          password: string | null
          product_id: string
          profile: string | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_details: string
          created_at?: string
          email?: string | null
          id?: string
          is_used?: boolean
          order_id?: string | null
          password?: string | null
          product_id: string
          profile?: string | null
          used_at?: string | null
        }
        Update: {
          account_details?: string
          created_at?: string
          email?: string | null
          id?: string
          is_used?: boolean
          order_id?: string | null
          password?: string | null
          product_id?: string
          profile?: string | null
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          activation_images: string[]
          activation_instructions: string | null
          category_id: string | null
          category_slug: string | null
          created_at: string
          description: string | null
          display_order: number
          id: string
          image_url: string | null
          is_active: boolean
          is_featured: boolean
          name: string
          old_price: number | null
          price: number
          stock: number
          updated_at: string
          variant_group: string | null
          variant_label: string | null
          variant_primary: boolean
          variant_sort: number
        }
        ComputedFields: never
        Insert: {
          activation_images?: string[]
          activation_instructions?: string | null
          category_id?: string | null
          category_slug?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          name: string
          old_price?: number | null
          price: number
          stock?: number
          updated_at?: string
          variant_group?: string | null
          variant_label?: string | null
          variant_primary?: boolean
          variant_sort?: number
        }
        Update: {
          activation_images?: string[]
          activation_instructions?: string | null
          category_id?: string | null
          category_slug?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          name?: string
          old_price?: number | null
          price?: number
          stock?: number
          updated_at?: string
          variant_group?: string | null
          variant_label?: string | null
          variant_primary?: boolean
          variant_sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_order_links: {
        Row: {
          created_at: string
          order_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          order_id: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          order_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_order_links_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_order_links_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          device_info: string | null
          endpoint: string
          id: string
          is_admin: boolean
          p256dh: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          device_info?: string | null
          endpoint: string
          id?: string
          is_admin?: boolean
          p256dh: string
          user_id?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          device_info?: string | null
          endpoint?: string
          id?: string
          is_admin?: boolean
          p256dh?: string
          user_id?: string | null
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_name: string
          id: string
          order_id: string | null
          product_id: string | null
          product_name: string | null
          rating: number
          source_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_name: string
          id?: string
          order_id?: string | null
          product_id?: string | null
          product_name?: string | null
          rating: number
          source_order_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_name?: string
          id?: string
          order_id?: string | null
          product_id?: string | null
          product_name?: string | null
          rating?: number
          source_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      social_links: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      store_images: {
        Row: {
          created_at: string
          id: string
          image_url: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          sort_order?: number
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      telegram_notified: {
        Row: {
          created_at: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          order_id: string
        }
        Update: {
          created_at?: string
          order_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_codes: {
        Row: {
          amount: number
          code: string
          created_at: string
          duration_start: string
          id: string
          redeemed_at: string | null
          redeemed_by: string | null
          valid_days: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          duration_start?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          valid_days?: number | null
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          duration_start?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          valid_days?: number | null
        }
        Relationships: []
      }
      wallet_lots: {
        Row: {
          amount: number
          code_id: string | null
          created_at: string
          expires_at: string | null
          id: string
          remaining: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          code_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          remaining: number
          user_id: string
        }
        Update: {
          amount?: number
          code_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          remaining?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_lots_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "wallet_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          lots: NonNullable<Json>
          order_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          kind: string
          lots?: NonNullable<Json>
          order_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          lots?: NonNullable<Json>
          order_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_log: {
        Row: {
          chat_id: string | null
          created_at: string
          id: number
          order_id: string | null
          reason: string | null
          request_id: number | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id?: string | null
          created_at?: string
          id?: number
          order_id?: string | null
          reason?: string | null
          request_id?: number | null
          url?: string | null
        }
        Update: {
          chat_id?: string | null
          created_at?: string
          id?: number
          order_id?: string | null
          reason?: string | null
          request_id?: number | null
          url?: string | null
        }
        Relationships: []
      }
      whatsapp_notified: {
        Row: {
          created_at: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          order_id: string
        }
        Update: {
          created_at?: string
          order_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_stock: {
        Args: { _code: string; _lines: string[]; _product_id: string }
        Returns: number
      }
      admin_add_stock_account: {
        Args: {
          _code: string
          _email: string
          _password: string
          _product_id: string
          _profile: string
        }
        Returns: string
      }
      admin_add_store_image: {
        Args: { _code: string; _image_url: string; _sort_order: number }
        Returns: string
      }
      admin_analytics: { Args: { _code: string }; Returns: Json }
      admin_block_entity: {
        Args: { _code: string; _reason: string; _type: string; _value: string }
        Returns: string
      }
      admin_check_code: { Args: { _code: string }; Returns: undefined }
      admin_complete_order_account: {
        Args: {
          _code: string
          _email: string
          _image_urls: string[]
          _order_id: string
          _password: string
          _profile: string
        }
        Returns: undefined
      }
      admin_complete_order_v2: {
        Args: {
          _code: string
          _image_urls: string[]
          _info: string
          _order_id: string
        }
        Returns: undefined
      }
      admin_count_customers: {
        Args: { _code: string; _search: string }
        Returns: number
      }
      admin_coupon_customers: {
        Args: { _code_id: string }
        Returns: {
          email: string
          full_name: string
          id: string
          sent_at: string
        }[]
      }
      admin_create_wallet_codes: {
        Args: { _amount: number; _count: number; _valid_days: number }
        Returns: {
          code: string
          id: string
        }[]
      }
      admin_create_wallet_codes_v2: {
        Args: {
          _amount: number
          _count: number
          _duration_start: string
          _valid_days: number
        }
        Returns: {
          code: string
          id: string
        }[]
      }
      admin_delete_category: {
        Args: { _code: string; _slug: string }
        Returns: undefined
      }
      admin_delete_order: {
        Args: { _code: string; _order_id: string }
        Returns: undefined
      }
      admin_delete_payment_method: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_delete_product: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_delete_review: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_delete_social: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_delete_stock: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_delete_store_image: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_delete_wallet_code: { Args: { _id: string }; Returns: undefined }
      admin_deliver_from_stock: {
        Args: { _code: string; _order_id: string }
        Returns: boolean
      }
      admin_get_private_settings: {
        Args: { _code: string }
        Returns: {
          key: string
          value: string
        }[]
      }
      admin_list_blocked: {
        Args: { _code: string }
        Returns: {
          created_at: string
          id: string
          reason: string
          type: string
          value: string
        }[]
      }
      admin_list_customers: {
        Args: {
          _code: string
          _limit: number
          _offset: number
          _search: string
        }
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          id: string
          joined_at: string
          orders_count: number
          phone: string
          role: string
        }[]
      }
      admin_list_orders: {
        Args: { _code: string }
        Returns: {
          created_at: string
          customer_email: string
          customer_ip: string
          customer_name: string
          customer_phone: string
          id: string
          items: Json
          payment_method_name: string
          payment_proof_url: string
          rejection_reason: string
          status: Database["public"]["Enums"]["order_status"]
          subscription_image_url: string
          subscription_image_urls: string[]
          subscription_info: string
          total: number
        }[]
      }
      admin_list_orders_discounts: { Args: { _code: string }; Returns: Json }
      admin_list_stock: {
        Args: { _code: string; _product_id: string }
        Returns: {
          account_details: string
          created_at: string
          id: string
          is_used: boolean
        }[]
      }
      admin_list_stock_v2: {
        Args: { _code: string; _product_id: string }
        Returns: {
          account_details: string
          created_at: string
          email: string
          id: string
          is_used: boolean
          password: string
          profile: string
        }[]
      }
      admin_order_push_enabled: {
        Args: { _endpoint: string }
        Returns: boolean
      }
      admin_push_material: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_push_remove: { Args: { _ids: string[] }; Returns: undefined }
      admin_push_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_register_order_push: {
        Args: {
          _auth: string
          _device?: string
          _endpoint: string
          _p256dh: string
        }
        Returns: boolean
      }
      admin_reorder_category: {
        Args: { _code: string; _slug: string; _sort_order: number }
        Returns: undefined
      }
      admin_send_coupon: {
        Args: { _code_id: string; _email: string }
        Returns: string
      }
      admin_set_setting: {
        Args: { _code: string; _key: string; _value: string }
        Returns: undefined
      }
      admin_stock_counts: {
        Args: { _code: string }
        Returns: {
          available: number
          product_id: string
          used: number
        }[]
      }
      admin_unblock_entity: {
        Args: { _code: string; _id: string }
        Returns: undefined
      }
      admin_unregister_order_push: {
        Args: { _endpoint: string }
        Returns: undefined
      }
      admin_update_status: {
        Args: {
          _code: string
          _order_id: string
          _reason?: string
          _status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      admin_upsert_category: {
        Args: {
          _code: string
          _icon: string
          _image_url?: string
          _name: string
          _new_slug: string
          _slug: string
          _sort_order: number
        }
        Returns: undefined
      }
      admin_upsert_payment_method: {
        Args: {
          _account_number: string
          _code: string
          _id: string
          _image_url: string
          _is_active: boolean
          _name: string
          _note: string
          _sort_order: number
          _tax: number
        }
        Returns: string
      }
      admin_upsert_payment_method_v2: {
        Args: {
          _account_number: string
          _barcode_url: string
          _code: string
          _id: string
          _image_url: string
          _is_active: boolean
          _name: string
          _note: string
          _sort_order: number
          _tax: number
        }
        Returns: string
      }
      admin_upsert_product_v2: {
        Args: {
          _category_slug: string
          _code: string
          _description: string
          _id: string
          _image_url: string
          _is_active: boolean
          _name: string
          _old_price: number
          _price: number
          _stock: number
        }
        Returns: string
      }
      admin_upsert_product_v4: {
        Args: {
          _activation_images?: string[]
          _activation_instructions?: string
          _category_slug: string
          _code: string
          _description: string
          _display_order?: number
          _id: string
          _image_url: string
          _is_active: boolean
          _is_featured?: boolean
          _name: string
          _old_price: number
          _price: number
          _stock: number
        }
        Returns: string
      }
      admin_upsert_social: {
        Args: {
          _code: string
          _id: string
          _image_url: string
          _is_active: boolean
          _name: string
          _sort_order: number
          _url: string
        }
        Returns: string
      }
      admin_wallet_codes: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          code: string
          created_at: string
          id: string
          redeemed_at: string
          redeemed_email: string
          redeemed_name: string
          valid_days: number
        }[]
      }
      admin_wallet_codes_v2: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_wallet_holders: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          email: string
          full_name: string
          next_expiry: string
          user_id: string
        }[]
      }
      admin_withdraw_wallet: {
        Args: { _amount?: number; _user_id: string }
        Returns: number
      }
      auto_advance_pending_orders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      auto_deliver_order: { Args: { _order_id: string }; Returns: boolean }
      caller_can_access_order: {
        Args: { _order_id: string; _tokens: string[] }
        Returns: boolean
      }
      can_add_order_items: { Args: { _order_id: string }; Returns: boolean }
      claim_first_admin: { Args: { _code: string }; Returns: string }
      claim_my_orders: {
        Args: { _ids: string[]; _tokens?: string[] }
        Returns: number
      }
      claim_my_orders_by_contact: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      discount_quote: {
        Args: { _code: string; _items: Json; _payment_method_id?: string }
        Returns: Json
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_orders_by_ids: {
        Args: { _ids: string[]; _tokens?: string[] }
        Returns: {
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string
          delivered_accounts: Json
          id: string
          items: Json
          rejection_reason: string
          reviewed: boolean
          status: Database["public"]["Enums"]["order_status"]
          subscription_image_url: string
          subscription_image_urls: string[]
          subscription_info: string
          total: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_blocked: {
        Args: { _email: string; _ip: string; _phone: string }
        Returns: boolean
      }
      link_push_orders: {
        Args: { _endpoint: string; _ids: string[]; _tokens?: string[] }
        Returns: number
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      my_account_devices: {
        Args: Record<PropertyKey, never>
        Returns: {
          is_current: boolean
          last_active_at: string
          session_id: string
          signed_in_at: string
          user_agent: string
        }[]
      }
      my_checkout_blocked: {
        Args: { _ids?: string[]; _ip?: string; _tokens?: string[] }
        Returns: boolean
      }
      my_coupons: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          discount_type: string
          discount_value: number
          id: string
          sent_at: string
          usable: boolean
        }[]
      }
      my_wallet: { Args: Record<PropertyKey, never>; Returns: Json }
      norm_phone: { Args: { _p: string }; Returns: string }
      normalize_discount_code: { Args: { _code: string }; Returns: string }
      notify_enabled: { Args: { _key: string }; Returns: boolean }
      order_guest_hash: { Args: { _token: string }; Returns: string }
      order_push_devices: {
        Args: { _order_id: string }
        Returns: {
          auth: string
          endpoint: string
          id: string
          p256dh: string
        }[]
      }
      product_sales_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          product_id: string
          sold: number
        }[]
      }
      push_public_key: { Args: Record<PropertyKey, never>; Returns: string }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      redeem_wallet_code: { Args: { _code: string }; Returns: Json }
      register_push_subscription: {
        Args: {
          _auth: string
          _device?: string
          _endpoint: string
          _p256dh: string
        }
        Returns: boolean
      }
      submit_checkout: {
        Args: {
          _customer_email: string
          _customer_ip: string
          _customer_name: string
          _customer_phone: string
          _discount_code: string
          _expected_total: number
          _items: Json
          _order_id: string
          _payment_method_id: string
          _payment_proof_url: string
        }
        Returns: string
      }
      submit_checkout_v2: {
        Args: {
          _customer_email: string
          _customer_ip: string
          _customer_name: string
          _customer_phone: string
          _discount_code: string
          _expected_total: number
          _guest_token: string
          _items: Json
          _order_id: string
          _payment_method_id: string
          _payment_proof_url: string
        }
        Returns: string
      }
      submit_checkout_wallet: {
        Args: {
          _customer_email: string
          _customer_ip: string
          _customer_name: string
          _customer_phone: string
          _discount_code: string
          _expected_total: number
          _guest_token: string
          _items: Json
          _order_id: string
        }
        Returns: string
      }
      submit_checkout_wallet_split: {
        Args: {
          _customer_email: string
          _customer_ip: string
          _customer_name: string
          _customer_phone: string
          _discount_code: string
          _expected_total: number
          _expected_wallet_amount: number
          _guest_token: string
          _items: Json
          _order_id: string
          _payment_method_id: string
          _payment_proof_url: string
        }
        Returns: string
      }
      submit_review: {
        Args: {
          _comment: string
          _guest_token?: string
          _order_id: string
          _product_id: string
          _rating: number
        }
        Returns: string
      }
      telegram_notify_order: { Args: { _order_id: string }; Returns: Json }
      track_ping: {
        Args: { _duration: number; _id: string; _session: string }
        Returns: undefined
      }
      track_view: {
        Args: {
          _device: string
          _path: string
          _referrer: string
          _session: string
          _ua: string
        }
        Returns: string
      }
      wallet_balance: { Args: { _uid: string }; Returns: number }
      wallet_code_expiry: {
        Args: {
          _created_at: string
          _duration_start: string
          _redeemed_at: string
          _valid_days: number
        }
        Returns: string
      }
      wallet_take: { Args: { _amount: number; _uid: string }; Returns: Json }
      whatsapp_notify_order: { Args: { _order_id: string }; Returns: Json }
      whatsapp_test_send: { Args: { _code: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
      order_status: "pending" | "processing" | "completed" | "cancelled"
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
    Enums: {
      app_role: ["admin", "user"],
      order_status: ["pending", "processing", "completed", "cancelled"],
    },
  },
} as const
