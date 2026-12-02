import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { WidgetSnapshot } from '../types/models';

export function renderDailyGymWidget(snapshot: WidgetSnapshot) {
  const totalCount = snapshot.topExercises.length;
  const checkedCount = snapshot.topExercises.filter((ex) => ex.isChecked).length;
  const canCompleteFromWidget =
    !snapshot.isCompleted &&
    !snapshot.isCheatFrozen &&
    !snapshot.isRestDay &&
    checkedCount > 0;

  const statusLabel = snapshot.isCompleted
    ? 'DONE ✓'
    : snapshot.isCheatFrozen
      ? 'FROZEN ❄'
      : snapshot.isRestDay
        ? 'REST DAY'
        : canCompleteFromWidget
          ? `SAVE ${checkedCount}/${totalCount} ✓`
          : 'TAP TO TICK';

  const statusBg = snapshot.isCompleted
    ? '#22C55E'
    : snapshot.isCheatFrozen
      ? '#22D3EE'
      : snapshot.isRestDay
        ? '#262A36'
        : '#CCFF00';

  const statusTextColor = snapshot.isRestDay ? '#9CA3B4' : '#0A0B0E';

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0A0B0E',
        borderRadius: 20,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#262A36',
      }}
    >
      {/* Top Row: Day + Status / Complete Pill */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: snapshot.deepLinkUrl }}
        >
          <TextWidget
            text={`${snapshot.dayName.toUpperCase()} • TODAY`}
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: '#9CA3B4',
              letterSpacing: 1,
            }}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            backgroundColor: statusBg,
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
          }}
          clickAction={canCompleteFromWidget ? 'COMPLETE_WORKOUT' : 'OPEN_URI'}
          clickActionData={
            canCompleteFromWidget ? { date: snapshot.date } : { uri: snapshot.deepLinkUrl }
          }
        >
          <TextWidget
            text={statusLabel}
            style={{
              fontSize: 11,
              fontWeight: '800',
              color: statusTextColor,
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Routine Title (tapping opens app) */}
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: snapshot.deepLinkUrl }}
      >
        <TextWidget
          text={snapshot.routineTitle}
          maxLines={1}
          style={{
            fontSize: 16,
            fontWeight: '800',
            color: '#F5F7FA',
            marginTop: 4,
          }}
        />
      </FlexWidget>

      {/* Interactive Exercise Tickmark Rows */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'column',
          marginTop: 6,
          marginBottom: 6,
        }}
      >
        {snapshot.isRestDay ? (
          <TextWidget
            text="Planned recovery day — streak stays protected."
            style={{
              fontSize: 12,
              color: '#9CA3B4',
            }}
          />
        ) : (
          snapshot.topExercises.slice(0, 4).map((ex, index) => {
            const isChecked = snapshot.isCompleted || ex.isChecked;
            return (
              <FlexWidget
                key={`${ex.exerciseId || ex.name}_${index}`}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 3,
                }}
                clickAction={snapshot.isCompleted ? 'OPEN_URI' : 'TOGGLE_EXERCISE'}
                clickActionData={
                  snapshot.isCompleted
                    ? { uri: snapshot.deepLinkUrl }
                    : { exerciseId: ex.exerciseId }
                }
              >
                <FlexWidget
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    flex: 1,
                    marginRight: 8,
                  }}
                >
                  <FlexWidget
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      backgroundColor: isChecked ? '#CCFF00' : '#13151B',
                      borderWidth: 1,
                      borderColor: isChecked ? '#CCFF00' : '#636A7B',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 7,
                    }}
                  >
                    <TextWidget
                      text={isChecked ? '✓' : ' '}
                      style={{
                        fontSize: 11,
                        fontWeight: '900',
                        color: '#0A0B0E',
                      }}
                    />
                  </FlexWidget>
                  <TextWidget
                    text={ex.name}
                    maxLines={1}
                    style={{
                      fontSize: 12,
                      fontWeight: isChecked ? '600' : '700',
                      color: isChecked ? '#9CA3B4' : '#F5F7FA',
                    }}
                  />
                </FlexWidget>

                <TextWidget
                  text={ex.target}
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: isChecked ? '#636A7B' : '#CCFF00',
                  }}
                />
              </FlexWidget>
            );
          })
        )}
      </FlexWidget>

      {/* Bottom Stats Row: Overall Streak + Cheat Days (tapping opens app) */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: '#1C1F28',
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: snapshot.deepLinkUrl }}
      >
        <TextWidget
          text={`🔥 ${snapshot.overallStreakDays}d Streak`}
          style={{
            fontSize: 13,
            fontWeight: '800',
            color: '#FF6B00',
          }}
        />
        <TextWidget
          text={`🛡️ ${snapshot.availableCheatDays} Cheat Left`}
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: '#22D3EE',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
