export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      accounts: {
        Row: {
          account_last4: string | null
          account_holder: string | null
          account_number: string | null
          bank_address: string | null
          bank_name: string | null
          branch_name: string | null
          card_expiry: string | null
          card_last4: string | null
          card_number: string | null
          card_type: string | null
          color: string
          created_at: string
          currency: string
          icon: string
          id: string
          is_active: boolean
          name: string
          opening_balance_enc: string
          provider: string | null
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_last4?: string | null
          account_holder?: string | null
          account_number?: string | null
          bank_address?: string | null
          bank_name?: string | null
          branch_name?: string | null
          card_expiry?: string | null
          card_last4?: string | null
          card_number?: string | null
          card_type?: string | null
          color?: string
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          is_active?: boolean
          name: string
          opening_balance_enc: string
          provider?: string | null
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_last4?: string | null
          account_holder?: string | null
          account_number?: string | null
          bank_address?: string | null
          bank_name?: string | null
          branch_name?: string | null
          card_expiry?: string | null
          card_last4?: string | null
          card_number?: string | null
          card_type?: string | null
          color?: string
          created_at?: string
          currency?: string
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          opening_balance_enc?: string
          provider?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          ip: string | null
          meta: Json
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          ip?: string | null
          meta?: Json
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          ip?: string | null
          meta?: Json
          target_user_id?: string | null
        }
        Relationships: []
      }
      ai_chat_messages: {
        Row: {
          chat_id: string
          content_enc: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          chat_id: string
          content_enc: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          chat_id?: string
          content_enc?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_chat_messages_chat_id_user_id_fkey"
            columns: ["chat_id", "user_id"]
            isOneToOne: false
            referencedRelation: "ai_chats"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "ai_chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_chats: {
        Row: {
          created_at: string
          id: string
          title_enc: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title_enc: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title_enc?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_chats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          created_at: string
          event: string
          id: number
          ip: string | null
          meta: Json
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event: string
          id?: never
          ip?: string | null
          meta?: Json
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: never
          ip?: string | null
          meta?: Json
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          id: string
          month: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          id?: string
          month: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          id?: string
          month?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "budgets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          color: string
          created_at: string
          icon: string
          id: string
          is_default: boolean
          kind: string
          name: string
          name_bn: string | null
          slug: string | null
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_default?: boolean
          kind: string
          name: string
          name_bn?: string | null
          slug?: string | null
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_default?: boolean
          kind?: string
          name?: string
          name_bn?: string | null
          slug?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      debt_payments: {
        Row: {
          account_id: string | null
          amount: number
          created_at: string
          debt_id: string
          id: string
          payment_date: string
          transaction_id: string | null
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount: number
          created_at?: string
          debt_id: string
          id?: string
          payment_date?: string
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          created_at?: string
          debt_id?: string
          id?: string
          payment_date?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "debt_payments_account_id_user_id_fkey"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "debt_payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_payments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          created_at: string
          direction: string
          due_date: string | null
          id: string
          is_settled: boolean | null
          notes: string | null
          paid_amount: number
          person_name: string
          principal: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          direction: string
          due_date?: string | null
          id?: string
          is_settled?: boolean | null
          notes?: string | null
          paid_amount?: number
          person_name: string
          principal: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          direction?: string
          due_date?: string | null
          id?: string
          is_settled?: boolean | null
          notes?: string | null
          paid_amount?: number
          person_name?: string
          principal?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "debts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_insights: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          locale: string
          model: string | null
          period_end: string | null
          period_start: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind: string
          locale?: string
          model?: string | null
          period_end?: string | null
          period_start?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          locale?: string
          model?: string | null
          period_end?: string | null
          period_start?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_insights_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_contributions: {
        Row: {
          amount: number
          contribution_date: string
          created_at: string
          goal_id: string
          id: string
          kind: string
          note: string | null
          user_id: string
        }
        Insert: {
          amount: number
          contribution_date?: string
          created_at?: string
          goal_id: string
          id?: string
          kind: string
          note?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          contribution_date?: string
          created_at?: string
          goal_id?: string
          id?: string
          kind?: string
          note?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_contributions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "savings_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_contributions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string | null
          error: string | null
          finished_at: string | null
          id: string
          lease_expires_at: string | null
          locked_by: string | null
          max_attempts: number
          payload: Json
          result: Json | null
          run_after: string
          started_at: string | null
          status: string
          type: string
          user_id: string | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          lease_expires_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          payload?: Json
          result?: Json | null
          run_after?: string
          started_at?: string | null
          status?: string
          type: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          lease_expires_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          payload?: Json
          result?: Json | null
          run_after?: string
          started_at?: string | null
          status?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      note_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_folders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          body_enc: string
          created_at: string
          deleted_at: string | null
          folder_id: string | null
          id: string
          pinned: boolean
          title_enc: string
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          body_enc: string
          created_at?: string
          deleted_at?: string | null
          folder_id?: string | null
          id?: string
          pinned?: boolean
          title_enc: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          body_enc?: string
          created_at?: string
          deleted_at?: string | null
          folder_id?: string | null
          id?: string
          pinned?: boolean
          title_enc?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "notes_folder_id_user_id_fkey"
            columns: ["folder_id", "user_id"]
            isOneToOne: false
            referencedRelation: "note_folders"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string | null
          id: string
          is_read: boolean
          link: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          currency: string
          dashboard_widgets: Json | null
          ledger_version: number
          full_name: string | null
          id: string
          locale: string
          month_start_day: number
          role: string
          suspended_at: string | null
          suspended_reason: string | null
          deletion_scheduled_at: string | null
          deletion_purge_at: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string
        }
        Insert: {
          avatar_path?: string | null
          created_at?: string
          currency?: string
          dashboard_widgets?: Json | null
          ledger_version?: number
          full_name?: string | null
          id: string
          locale?: string
          month_start_day?: number
          role?: string
          suspended_at?: string | null
          suspended_reason?: string | null
          deletion_scheduled_at?: string | null
          deletion_purge_at?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          currency?: string
          dashboard_widgets?: Json | null
          ledger_version?: number
          full_name?: string | null
          id?: string
          locale?: string
          month_start_day?: number
          role?: string
          suspended_at?: string | null
          suspended_reason?: string | null
          deletion_scheduled_at?: string | null
          deletion_purge_at?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      recurring_transactions: {
        Row: {
          account_id: string
          amount_enc: string
          category_id: string | null
          created_at: string
          description: string
          end_date: string | null
          frequency: string
          id: string
          interval_count: number
          is_active: boolean
          next_run_date: string
          remind_days_before: number
          start_date: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          amount_enc: string
          category_id?: string | null
          created_at?: string
          description: string
          end_date?: string | null
          frequency: string
          id?: string
          interval_count?: number
          is_active?: boolean
          next_run_date?: string
          remind_days_before?: number
          start_date?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          amount_enc?: string
          category_id?: string | null
          created_at?: string
          description?: string
          end_date?: string | null
          frequency?: string
          id?: string
          interval_count?: number
          is_active?: boolean
          next_run_date?: string
          remind_days_before?: number
          start_date?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_transactions_account_id_user_id_fkey"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "recurring_transactions_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "recurring_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_goals: {
        Row: {
          color: string
          created_at: string
          current_amount: number
          icon: string
          id: string
          is_completed: boolean
          name: string
          target_amount: number
          target_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          current_amount?: number
          icon?: string
          id?: string
          is_completed?: boolean
          name: string
          target_amount: number
          target_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          current_amount?: number
          icon?: string
          id?: string
          is_completed?: boolean
          name?: string
          target_amount?: number
          target_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "savings_goals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      todos: {
        Row: {
          created_at: string
          done: boolean
          done_at: string | null
          due_date: string | null
          id: string
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          done?: boolean
          done_at?: string | null
          due_date?: string | null
          id?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          done?: boolean
          done_at?: string | null
          due_date?: string | null
          id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "todos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_splits: {
        Row: {
          account_id: string | null
          amount_enc: string
          category_id: string | null
          created_at: string
          id: string
          position: number
          transaction_id: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount_enc: string
          category_id?: string | null
          created_at?: string
          id?: string
          position: number
          transaction_id: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount_enc?: string
          category_id?: string | null
          created_at?: string
          id?: string
          position?: number
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_splits_account_fkey"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transaction_splits_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transaction_splits_transaction_id_user_id_fkey"
            columns: ["transaction_id", "user_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transaction_splits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string
          amount_enc: string
          category_id: string | null
          client_request_id: string | null
          created_at: string
          description: string | null
          id: string
          is_outflow: boolean
          notes: string | null
          receipt_url: string | null
          recurring_id: string | null
          split_account_ids: string[]
          split_category_ids: string[]
          transaction_date: string
          transfer_id: string | null
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          amount_enc: string
          category_id?: string | null
          client_request_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_outflow?: boolean
          notes?: string | null
          receipt_url?: string | null
          recurring_id?: string | null
          split_account_ids?: string[]
          split_category_ids?: string[]
          transaction_date?: string
          transfer_id?: string | null
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          amount_enc?: string
          category_id?: string | null
          client_request_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_outflow?: boolean
          notes?: string | null
          receipt_url?: string | null
          recurring_id?: string | null
          split_account_ids?: string[]
          split_category_ids?: string[]
          transaction_date?: string
          transfer_id?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_user_id_fkey"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_transfer_id_user_id_fkey"
            columns: ["transfer_id", "user_id"]
            isOneToOne: false
            referencedRelation: "transfers"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transfers: {
        Row: {
          amount_enc: string
          client_request_id: string | null
          created_at: string
          description: string | null
          fee_enc: string
          from_account_id: string
          id: string
          to_account_id: string
          transfer_date: string
          user_id: string
        }
        Insert: {
          amount_enc: string
          client_request_id?: string | null
          created_at?: string
          description?: string | null
          fee_enc: string
          from_account_id: string
          id?: string
          to_account_id: string
          transfer_date?: string
          user_id: string
        }
        Update: {
          amount_enc?: string
          client_request_id?: string | null
          created_at?: string
          description?: string | null
          fee_enc?: string
          from_account_id?: string
          id?: string
          to_account_id?: string
          transfer_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfers_from_account_id_user_id_fkey"
            columns: ["from_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transfers_to_account_id_user_id_fkey"
            columns: ["to_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transfers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_balance_history: {
        Args: { p_account: string; p_from: string; p_to: string }
        Returns: {
          balance: number
          day: string
        }[]
      }
      account_totals: {
        Args: { p_from: string; p_to: string }
        Returns: {
          account_id: string
          expense: number
          income: number
        }[]
      }
      admin_audit: {
        Args: {
          p_action: string
          p_ip?: string
          p_meta?: Json
          p_target?: string
        }
        Returns: undefined
      }
      admin_clear_secret: {
        Args: { p_ip?: string; p_name: string }
        Returns: undefined
      }
      admin_get_deletion: { Args: { p_user: string }; Returns: Json }
      admin_restore_user: {
        Args: { p_ip?: string; p_user: string }
        Returns: undefined
      }
      admin_schedule_user_deletion: {
        Args: { p_ip?: string; p_user: string }
        Returns: string
      }
      admin_secret_status: { Args: never; Returns: Json }
      admin_set_secret: {
        Args: { p_cipher: string; p_ip?: string; p_last4: string; p_name: string }
        Returns: undefined
      }
      admin_force_signout: {
        Args: { p_ip?: string; p_user: string }
        Returns: number
      }
      admin_get_settings: { Args: never; Returns: Json }
      admin_get_user: { Args: { p_ip?: string; p_user: string }; Returns: Json }
      admin_grant_cli: {
        Args: { p_email: string; p_role: string }
        Returns: string
      }
      admin_list_users: {
        Args: {
          p_before_created?: string
          p_before_id?: string
          p_limit?: number
          p_search?: string
        }
        Returns: {
          accounts_count: number
          created_at: string
          email: string
          email_confirmed_at: string
          full_name: string
          last_sign_in_at: string
          locale: string
          role: string
          suspended_at: string
          transactions_count: number
          user_id: string
        }[]
      }
      admin_overview: { Args: never; Returns: Json }
      admin_set_role: {
        Args: { p_ip?: string; p_role: string; p_user: string }
        Returns: undefined
      }
      accept_terms: { Args: { p_version: string }; Returns: undefined }
      admin_set_setting: {
        Args: { p_ip?: string; p_key: string; p_value: Json }
        Returns: undefined
      }
      admin_suspend_user: {
        Args: { p_ip?: string; p_reason: string; p_user: string }
        Returns: undefined
      }
      admin_unsuspend_user: {
        Args: { p_ip?: string; p_user: string }
        Returns: undefined
      }
      get_secret_cipher: { Args: { p_name: string }; Returns: string }
      cashflow: {
        Args: {
          p_account?: string
          p_bucket?: string
          p_from: string
          p_to: string
        }
        Returns: {
          bucket: string
          expense: number
          income: number
        }[]
      }
      category_totals: {
        Args: {
          p_account?: string
          p_from: string
          p_kind?: string
          p_to: string
        }
        Returns: {
          category_id: string
          total: number
          tx_count: number
        }[]
      }
      claim_jobs: {
        Args: { p_lease_seconds?: number; p_limit?: number; p_worker: string }
        Returns: {
          attempts: number
          created_at: string
          dedupe_key: string | null
          error: string | null
          finished_at: string | null
          id: string
          lease_expires_at: string | null
          locked_by: string | null
          max_attempts: number
          payload: Json
          result: Json | null
          run_after: string
          started_at: string | null
          status: string
          type: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cleanup_jobs: { Args: { p_keep?: string }; Returns: number }
      complete_job: {
        Args: { p_id: string; p_result?: Json; p_worker: string }
        Returns: boolean
      }
      create_transfer: {
        Args: {
          p_amount: number
          p_date?: string
          p_description?: string
          p_fee?: number
          p_from: string
          p_request_id?: string
          p_to: string
        }
        Returns: string
      }
      enqueue_job: {
        Args: {
          p_dedupe_key?: string
          p_min_interval?: string
          p_payload?: Json
          p_run_after?: string
          p_type: string
        }
        Returns: string
      }
      fail_job: {
        Args: {
          p_error: string
          p_id: string
          p_retryable?: boolean
          p_worker: string
        }
        Returns: string
      }
      health: { Args: never; Returns: number }
      heartbeat_job: {
        Args: { p_id: string; p_lease_seconds?: number; p_worker: string }
        Returns: boolean
      }
      is_admin: { Args: never; Returns: boolean }
      is_support: { Args: never; Returns: boolean }
      net_worth_by_month: {
        Args: { p_months?: number }
        Returns: {
          balance: number
          month_end: string
        }[]
      }
      process_recurring: { Args: { p_today?: string }; Returns: number }
      process_recurring_all: { Args: { p_today?: string }; Returns: number }
      process_recurring_for: {
        Args: { p_today: string; p_user: string }
        Returns: number
      }
      public_settings: { Args: never; Returns: Json }
      create_transfer_rows: { Args: { p_legs: Json; p_transfer: Json }; Returns: string }
      mark_plain_amounts: { Args: never; Returns: number }
      recurring_due_users: { Args: { p_today?: string }; Returns: string[] }
      replace_transaction_splits: { Args: { p_lines: Json; p_transaction_id: string }; Returns: undefined }
      seal_amounts: { Args: { p_rows: Json; p_table: string }; Returns: number }
      seal_notes: { Args: { p_rows: Json }; Returns: number }
      users_with_unsealed_amounts: { Args: never; Returns: string[] }
      queue_depth: {
        Args: never
        Returns: {
          failed_last_hour: number
          oldest_queued_seconds: number
          queued: number
          running: number
        }[]
      }
      reap_expired_jobs: { Args: never; Returns: number }
      record_debt_payment: {
        Args: {
          p_account?: string
          p_amount: number
          p_amount_enc?: string
          p_date?: string
          p_debt: string
          p_tx_id?: string
        }
        Returns: undefined
      }
      restore_backup: { Args: { p: Json }; Returns: Json }
      seed_default_categories: { Args: { p_user: string }; Returns: undefined }
      signup_check: { Args: { p_email: string }; Returns: string }
      write_audit: {
        Args: {
          p_event: string
          p_ip?: string
          p_meta?: Json
          p_user_agent?: string
        }
        Returns: undefined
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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

