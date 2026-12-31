
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "description": string | null,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"brands": {
                  Row: {
                    "country": string | null,"created_at": string,"description": Json | null,"id": string,"logo_url": string | null,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country"?: string | null,"created_at"?: string,"description"?: Json | null,"id"?: string,"logo_url"?: string | null,"name": string,"slug": string
                  }
                  Update: {
                    "country"?: string | null,"created_at"?: string,"description"?: Json | null,"id"?: string,"logo_url"?: string | null,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"car_media": {
                  Row: {
                    "alt": Json | null,"car_id": string,"created_at": string,"credit": string | null,"id": string,"license": string | null,"sort_order": number,"source_url": string | null,"type": Database["public"]['Enums']["media_type"],"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: Json | null,"car_id": string,"created_at"?: string,"credit"?: string | null,"id"?: string,"license"?: string | null,"sort_order"?: number,"source_url"?: string | null,"type": Database["public"]['Enums']["media_type"],"url": string
                  }
                  Update: {
                    "alt"?: Json | null,"car_id"?: string,"created_at"?: string,"credit"?: string | null,"id"?: string,"license"?: string | null,"sort_order"?: number,"source_url"?: string | null,"type"?: Database["public"]['Enums']["media_type"],"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_media_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "car_media_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    }
                  ]
                },"car_models": {
                  Row: {
                    "body_type": Database["public"]['Enums']["body_type"],"brand_id": string,"created_at": string,"description": Json | null,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body_type": Database["public"]['Enums']["body_type"],"brand_id": string,"created_at"?: string,"description"?: Json | null,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "body_type"?: Database["public"]['Enums']["body_type"],"brand_id"?: string,"created_at"?: string,"description"?: Json | null,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_models_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"car_specs": {
                  Row: {
                    "accel_0_100": number | null,"car_id": string,"horsepower": number | null,"top_speed_kmh": number | null,"torque_nm": number | null,"transmission": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accel_0_100"?: number | null,"car_id": string,"horsepower"?: number | null,"top_speed_kmh"?: number | null,"torque_nm"?: number | null,"transmission"?: string | null
                  }
                  Update: {
                    "accel_0_100"?: number | null,"car_id"?: string,"horsepower"?: number | null,"top_speed_kmh"?: number | null,"torque_nm"?: number | null,"transmission"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_specs_car_id_fkey"
      columns: ["car_id"]
isOneToOne: true
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "car_specs_car_id_fkey"
      columns: ["car_id"]
isOneToOne: true
      referencedRelation: "cars"
      referencedColumns: ["id"]
    }
                  ]
                },"cars": {
                  Row: {
                    "condition": Database["public"]['Enums']["car_condition"],"created_at": string,"description": Json | null,"fuel_type": Database["public"]['Enums']["fuel_type"],"glb_url": string | null,"id": string,"is_published": boolean,"mileage_km": number,"model_author": string | null,"model_downloaded_at": string | null,"model_id": string,"model_license": string | null,"model_source_url": string | null,"price": number,"slug": string,"status": Database["public"]['Enums']["car_status"],"thumbnail_url": string | null,"updated_at": string,"vin": string | null,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "condition": Database["public"]['Enums']["car_condition"],"created_at"?: string,"description"?: Json | null,"fuel_type": Database["public"]['Enums']["fuel_type"],"glb_url"?: string | null,"id"?: string,"is_published"?: boolean,"mileage_km"?: number,"model_author"?: string | null,"model_downloaded_at"?: string | null,"model_id": string,"model_license"?: string | null,"model_source_url"?: string | null,"price": number,"slug": string,"status"?: Database["public"]['Enums']["car_status"],"thumbnail_url"?: string | null,"updated_at"?: string,"vin"?: string | null,"year": number
                  }
                  Update: {
                    "condition"?: Database["public"]['Enums']["car_condition"],"created_at"?: string,"description"?: Json | null,"fuel_type"?: Database["public"]['Enums']["fuel_type"],"glb_url"?: string | null,"id"?: string,"is_published"?: boolean,"mileage_km"?: number,"model_author"?: string | null,"model_downloaded_at"?: string | null,"model_id"?: string,"model_license"?: string | null,"model_source_url"?: string | null,"price"?: number,"slug"?: string,"status"?: Database["public"]['Enums']["car_status"],"thumbnail_url"?: string | null,"updated_at"?: string,"vin"?: string | null,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cars_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "car_models"
      referencedColumns: ["id"]
    }
                  ]
                },"config_options": {
                  Row: {
                    "created_at": string,"id": string,"is_default": boolean,"material_key": string,"model_id": string,"name": NonNullable<Json>,"price_delta": number,"sort_order": number,"type": Database["public"]['Enums']["option_type"],"value_hex": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"material_key": string,"model_id": string,"name": NonNullable<Json>,"price_delta"?: number,"sort_order"?: number,"type": Database["public"]['Enums']["option_type"],"value_hex"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"material_key"?: string,"model_id"?: string,"name"?: NonNullable<Json>,"price_delta"?: number,"sort_order"?: number,"type"?: Database["public"]['Enums']["option_type"],"value_hex"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "config_options_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "car_models"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"customer_id": string,"id": string,"kind": Database["public"]['Enums']["conversation_kind"],"staff_id": string | null,"status": Database["public"]['Enums']["conversation_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"customer_id": string,"id"?: string,"kind": Database["public"]['Enums']["conversation_kind"],"staff_id"?: string | null,"status"?: Database["public"]['Enums']["conversation_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"customer_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["conversation_kind"],"staff_id"?: string | null,"status"?: Database["public"]['Enums']["conversation_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"exchange_rates": {
                  Row: {
                    "created_at": string,"currency": string,"fetched_at": string,"id": string,"rate_per_vnd": number,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency": string,"fetched_at": string,"id"?: string,"rate_per_vnd": number,"source": string
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"fetched_at"?: string,"id"?: string,"rate_per_vnd"?: number,"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"favorites": {
                  Row: {
                    "car_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "car_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"inquiries": {
                  Row: {
                    "car_id": string | null,"created_at": string,"email": string,"id": string,"message": string,"name": string,"phone": string | null,"status": Database["public"]['Enums']["inquiry_status"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id"?: string | null,"created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"phone"?: string | null,"status"?: Database["public"]['Enums']["inquiry_status"],"user_id"?: string | null
                  }
                  Update: {
                    "car_id"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["inquiry_status"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "inquiries_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inquiries_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inquiries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"id": string,"read_at": string | null,"sender_id": string | null,"sender_type": Database["public"]['Enums']["sender_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"read_at"?: string | null,"sender_id"?: string | null,"sender_type": Database["public"]['Enums']["sender_type"]
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"read_at"?: string | null,"sender_id"?: string | null,"sender_type"?: Database["public"]['Enums']["sender_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": string,"payload": NonNullable<Json>,"read_at": string | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"read_at"?: string | null,"type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"read_at"?: string | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"car_id": string,"created_at": string,"deposit_amount": number,"expires_at": string | null,"id": string,"paid_at": string | null,"policy_accepted_at": string | null,"saved_config_id": string | null,"status": Database["public"]['Enums']["order_status"],"total_price": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"car_id": string,"created_at"?: string,"deposit_amount": number,"expires_at"?: string | null,"id"?: string,"paid_at"?: string | null,"policy_accepted_at"?: string | null,"saved_config_id"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"total_price": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"car_id"?: string,"created_at"?: string,"deposit_amount"?: number,"expires_at"?: string | null,"id"?: string,"paid_at"?: string | null,"policy_accepted_at"?: string | null,"saved_config_id"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"total_price"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_saved_config_id_fkey"
      columns: ["saved_config_id"]
isOneToOne: false
      referencedRelation: "saved_configs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"order_id": string,"provider": string,"raw": Json | null,"refund_due": boolean,"refund_error": string | null,"refund_raw": Json | null,"refund_reference": string | null,"refund_started_at": string | null,"refunded_at": string | null,"status": Database["public"]['Enums']["payment_status"],"transaction_ref": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"order_id": string,"provider": string,"raw"?: Json | null,"refund_due"?: boolean,"refund_error"?: string | null,"refund_raw"?: Json | null,"refund_reference"?: string | null,"refund_started_at"?: string | null,"refunded_at"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"transaction_ref": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"order_id"?: string,"provider"?: string,"raw"?: Json | null,"refund_due"?: boolean,"refund_error"?: string | null,"refund_raw"?: Json | null,"refund_reference"?: string | null,"refund_started_at"?: string | null,"refunded_at"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"transaction_ref"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"deletion_requested_at": string | null,"email": string,"erased_at": string | null,"full_name": string | null,"id": string,"locale": string,"phone": string | null,"role": Database["public"]['Enums']["user_role"],"terms_accepted_at": string | null,"terms_version": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"deletion_requested_at"?: string | null,"email": string,"erased_at"?: string | null,"full_name"?: string | null,"id": string,"locale"?: string,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"deletion_requested_at"?: string | null,"email"?: string,"erased_at"?: string | null,"full_name"?: string | null,"id"?: string,"locale"?: string,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "expires_at": string,"hits": number,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "expires_at": string,"hits": number,"key": string
                  }
                  Update: {
                    "expires_at"?: string,"hits"?: number,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "car_id": string,"comment": string | null,"created_at": string,"id": string,"is_approved": boolean,"rating": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"comment"?: string | null,"created_at"?: string,"id"?: string,"is_approved"?: boolean,"rating": number,"user_id": string
                  }
                  Update: {
                    "car_id"?: string,"comment"?: string | null,"created_at"?: string,"id"?: string,"is_approved"?: boolean,"rating"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_configs": {
                  Row: {
                    "car_id": string,"created_at": string,"id": string,"name": string | null,"options_json": NonNullable<Json>,"total_price": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"created_at"?: string,"id"?: string,"name"?: string | null,"options_json": NonNullable<Json>,"total_price": number,"user_id": string
                  }
                  Update: {
                    "car_id"?: string,"created_at"?: string,"id"?: string,"name"?: string | null,"options_json"?: NonNullable<Json>,"total_price"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_configs_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_configs_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_configs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"showroom_slots": {
                  Row: {
                    "car_id": string,"id": string,"pos_x": number,"pos_y": number,"pos_z": number,"rot_y": number,"scale": number,"spot": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"id"?: string,"pos_x"?: number,"pos_y"?: number,"pos_z"?: number,"rot_y"?: number,"scale"?: number,"spot"?: string | null
                  }
                  Update: {
                    "car_id"?: string,"id"?: string,"pos_x"?: number,"pos_y"?: number,"pos_z"?: number,"rot_y"?: number,"scale"?: number,"spot"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "showroom_slots_car_id_fkey"
      columns: ["car_id"]
isOneToOne: true
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "showroom_slots_car_id_fkey"
      columns: ["car_id"]
isOneToOne: true
      referencedRelation: "cars"
      referencedColumns: ["id"]
    }
                  ]
                },"test_drive_bookings": {
                  Row: {
                    "car_id": string,"created_at": string,"customer_note": string | null,"ends_at": string,"id": string,"phone": string | null,"scheduled_at": string,"staff_note": string | null,"status": Database["public"]['Enums']["booking_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"created_at"?: string,"customer_note"?: string | null,"ends_at": string,"id"?: string,"phone"?: string | null,"scheduled_at": string,"staff_note"?: string | null,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "car_id"?: string,"created_at"?: string,"customer_note"?: string | null,"ends_at"?: string,"id"?: string,"phone"?: string | null,"scheduled_at"?: string,"staff_note"?: string | null,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "test_drive_bookings_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "test_drive_bookings_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "test_drive_bookings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_events": {
                  Row: {
                    "created_at": string,"event_id": string,"id": string,"payload": NonNullable<Json>,"processed_at": string | null,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"id"?: string,"payload": NonNullable<Json>,"processed_at"?: string | null,"provider": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"provider"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "car_cards": {
                  Row: {
                    "accel_0_100": number | null,"body_type": Database["public"]['Enums']["body_type"],"brand_name": string,"brand_slug": string,"condition": Database["public"]['Enums']["car_condition"],"created_at": string,"fuel_type": Database["public"]['Enums']["fuel_type"],"horsepower": number | null,"id": string,"is_published": boolean,"mileage_km": number,"model_name": string,"price": number,"search_name": string | null,"slug": string,"status": Database["public"]['Enums']["car_status"],"thumbnail_url": string | null,"year": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "begin_refund":
{ Args: { "p_payment": string }; Returns: {
              "amount": number,
"created_at": string,
"id": string,
"order_id": string,
"provider": string,
"raw": Json | null,
"refund_due": boolean,
"refund_error": string | null,
"refund_raw": Json | null,
"refund_reference": string | null,
"refund_started_at": string | null,
"refunded_at": string | null,
"status": Database["public"]['Enums']["payment_status"],
"transaction_ref": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: false
        isSetofReturn: true
      } },
"book_test_drive":
{ Args: { "p_car": string,"p_note"?: string,"p_phone": string,"p_start": string,"p_user": string }; Returns: {
              "booking_id": string,"result": string
            }[]
                           },
"cancel_order":
{ Args: { "p_actor": string,"p_by": string,"p_expect_refund"?: boolean,"p_order": string,"p_reason"?: string }; Returns: {
              "car_id": string,"refund": boolean,"result": string
            }[]
                           },
"cancel_pending_order":
{ Args: { "p_order": string,"p_user": string }; Returns: boolean
                           },
"cancel_test_drive":
{ Args: { "p_booking": string,"p_user": string }; Returns: boolean
                           },
"complete_order":
{ Args: { "p_actor": string,"p_order": string }; Returns: {
              "car_id": string,"result": string
            }[]
                           },
"create_deposit_order":
{ Args: { "p_car": string,"p_user": string }; Returns: {
              "order_id": string,"result": string
            }[]
                           },
"decide_test_drive":
{ Args: { "p_actor": string,"p_booking": string,"p_note"?: string,"p_to": Database["public"]['Enums']["booking_status"] }; Returns: boolean
                           },
"erase_account":
{ Args: { "p_actor": string,"p_user": string }; Returns: string
                           },
"finish_refund":
{ Args: { "p_actor": string,"p_error": string,"p_payload": Json,"p_payment": string }; Returns: boolean
                           },
"move_test_drive":
{ Args: { "p_actor": string,"p_booking": string,"p_start": string }; Returns: string
                           },
"place_car":
{ Args: { "p_car_id": string,"p_spot"?: string }; Returns: undefined
                           },
"record_refund":
{ Args: { "p_actor": string,"p_payment": string,"p_reference": string }; Returns: boolean
                           },
"request_erasure":
{ Args: { "p_user": string }; Returns: string
                           },
"save_config_option":
{ Args: { "p_id"?: string,"p_is_default": boolean,"p_material_key": string,"p_model_id": string,"p_name": unknown,"p_price_delta": number,"p_type": Database["public"]['Enums']["option_type"],"p_value_hex"?: string }; Returns: string
                           },
"settle_payment":
{ Args: { "p_amount": number,"p_event": string,"p_payload": Json,"p_provider": string,"p_ref": string,"p_success": boolean }; Returns: {
              "car_id": string,"order_id": string,"result": string
            }[]
                           },
"start_payment":
{ Args: { "p_order": string,"p_provider": string,"p_user": string }; Returns: {
              "amount": number,
"created_at": string,
"id": string,
"order_id": string,
"provider": string,
"raw": Json | null,
"refund_due": boolean,
"refund_error": string | null,
"refund_raw": Json | null,
"refund_reference": string | null,
"refund_started_at": string | null,
"refunded_at": string | null,
"status": Database["public"]['Enums']["payment_status"],
"transaction_ref": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "payments"
        isOneToOne: false
        isSetofReturn: true
      } },
"take_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_seconds": number }; Returns: boolean
                           },
"withdraw_erasure":
{ Args: { "p_user": string }; Returns: boolean
                           }
          }
          Enums: {
            "body_type": "coupe"|"convertible"|"roadster"|"sedan"|"suv"|"hatchback","booking_status": "pending"|"confirmed"|"rejected"|"cancelled"|"completed","car_condition": "new"|"used","car_status": "available"|"holding"|"reserved"|"sold","conversation_kind": "staff"|"bot","conversation_status": "open"|"handed_off"|"closed","fuel_type": "petrol"|"diesel"|"hybrid"|"electric","inquiry_status": "new"|"in_progress"|"closed","media_type": "image"|"video"|"panorama","option_type": "paint"|"wheel"|"interior","order_status": "pending_payment"|"deposit_paid"|"cancelled"|"expired"|"refunded"|"completed","payment_status": "pending"|"succeeded"|"failed"|"refunded","sender_type": "customer"|"staff"|"bot","user_role": "customer"|"staff"|"admin"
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
            "body_type": ["coupe", "convertible", "roadster", "sedan", "suv", "hatchback"],"booking_status": ["pending", "confirmed", "rejected", "cancelled", "completed"],"car_condition": ["new", "used"],"car_status": ["available", "holding", "reserved", "sold"],"conversation_kind": ["staff", "bot"],"conversation_status": ["open", "handed_off", "closed"],"fuel_type": ["petrol", "diesel", "hybrid", "electric"],"inquiry_status": ["new", "in_progress", "closed"],"media_type": ["image", "video", "panorama"],"option_type": ["paint", "wheel", "interior"],"order_status": ["pending_payment", "deposit_paid", "cancelled", "expired", "refunded", "completed"],"payment_status": ["pending", "succeeded", "failed", "refunded"],"sender_type": ["customer", "staff", "bot"],"user_role": ["customer", "staff", "admin"]
          }
        }
} as const
