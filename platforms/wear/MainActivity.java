package com.example.farad.wear;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.speech.RecognizerIntent;
import android.widget.*;
import android.graphics.Color;
import java.util.ArrayList;

/** A dedicated local Wear OS planner. No account, server key or booking claim. */
public class MainActivity extends Activity {
  private EditText words; private TextView reply; private String pickup="", destination="";
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    ScrollView scroll=new ScrollView(this); LinearLayout page=new LinearLayout(this); page.setOrientation(LinearLayout.VERTICAL);page.setPadding(32,24,32,48);scroll.addView(page);
    TextView title=new TextView(this);title.setText("Farad\nYour journey plan");title.setTextSize(22);page.addView(title);
    TextView notice=new TextView(this);notice.setText("Planning only. No rides or deliveries are arranged. Use public places.");notice.setTextSize(16);page.addView(notice);
    words=new EditText(this);words.setHint("From a market to a station");words.setTextSize(18);words.setMaxLines(4);words.setSingleLine(false);words.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(500)});page.addView(words);
    button(page,"Add to plan",()->plan(words.getText().toString()));
    button(page,"Use voice",()->{new android.app.AlertDialog.Builder(this).setTitle("Use voice?").setMessage("Your watch may send speech to its speech service. Check the words before adding them. You can type instead.").setNegativeButton("Go back",null).setPositiveButton("Continue",(d,w)->{try{Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);startActivityForResult(intent,7);}catch(Exception error){reply.setText("Voice is unavailable. Please type.");}}).show();});
    reply=new TextView(this);reply.setTextSize(18);reply.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);reply.setText("Where would you like to start?");page.addView(reply);
    button(page,"Save on this watch",()->{if(pickup.isEmpty()||destination.isEmpty()){reply.setText("Add both public places first.");return;}new android.app.AlertDialog.Builder(this).setTitle("Save on this watch?").setMessage("Anyone using this app on this watch can see the public place names. Nothing is uploaded.").setNegativeButton("Go back",null).setPositiveButton("Save",(d,w)->{getPreferences(MODE_PRIVATE).edit().putString("pickup",pickup).putString("destination",destination).apply();reply.setText("Saved locally. Nothing has been booked.");}).show();});
    button(page,"Open saved plan",()->{pickup=getPreferences(MODE_PRIVATE).getString("pickup","");destination=getPreferences(MODE_PRIVATE).getString("destination","");showPlan();});
    button(page,"Clear local plan",()->new android.app.AlertDialog.Builder(this).setTitle("Clear this watch's plan?").setMessage("Only these local notes are removed. Other accounts and devices are unchanged.").setNegativeButton("Back",null).setPositiveButton("Clear",(d,w)->{getPreferences(MODE_PRIVATE).edit().clear().apply();pickup="";destination="";showPlan();}).show());
    TextView help=new TextView(this);help.setText("Account features remain on the phone/website. This watch app does not provide navigation, live tracking or bookings.\nSupport: support@praetechnologies.online");help.setTextSize(14);page.addView(help);setContentView(scroll);
  }
  private void button(LinearLayout page,String label,Runnable action){Button button=new Button(this);button.setText(label);button.setTextSize(16);button.setMinHeight(52);button.setOnClickListener(v->action.run());page.addView(button,new LinearLayout.LayoutParams(-1,-2));}
  private void plan(String value){String text=value.trim();if(text.isEmpty()){reply.setText("Enter a public place or describe your route.");return;}java.util.regex.Matcher match=java.util.regex.Pattern.compile("\\bfrom\\s+(.+?)\\s+to\\s+(.+)",java.util.regex.Pattern.CASE_INSENSITIVE).matcher(text);if(match.find()){pickup=match.group(1).trim();destination=match.group(2).trim();}else if(pickup.isEmpty()){pickup=text;}else{destination=text;}words.setText("");showPlan();}
  private void showPlan(){reply.setText(pickup.isEmpty()?"Where would you like to start?":destination.isEmpty()?"From: "+pickup+"\nWhere would you like to go?":"From: "+pickup+"\nTo: "+destination+"\nPlanning only. No booking or fare.");}
  protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==7&&result==RESULT_OK&&data!=null){ArrayList<String> values=data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);if(values!=null&&!values.isEmpty())words.setText(values.get(0));}}
}
